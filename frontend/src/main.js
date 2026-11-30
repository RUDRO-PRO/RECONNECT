import { confirmRemoval } from "./confirmRemoval.js";
import { shortlist } from "./shortlist.js";
import { connectionPage, connectionRow } from './connections.js';
import "./pwa.js";
import { createApiClient, createRequest } from "./apiClient.js";
import { createPoller, debounce } from "./poller.js";
import { installReadiness, teamControls } from "./readiness.js";
import { installSocialUI } from "./social.js";
import { SESSION_KEY, readSession, validateSession } from "./session.js";
import { shareTools, inviteUrl } from "./communities.js";
import { compressPhoto, compressStoredPhoto } from "./photo.js";
import "./style.css";
import { initDotMatrixCanvas } from "./canvas.js";
import {
  $,
  escape,
  avatar,
  tags,
  link,
  profileCard,
  publicProfile,
  skillRow,
  projectRow,
  squadRing,
  inviteButton,
} from "./ui.js";
const TOKEN_KEY = "reconnect_token";
const storage = {
  get: (key) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set: (key, value) => {
    try {
      value === null
        ? localStorage.removeItem(key)
        : localStorage.setItem(key, value);
    } catch {}
  },
};
const initialToken = storage.get(TOKEN_KEY);
const cachedSession = readSession(storage, initialToken);
const state = {
  token: initialToken,
  user: cachedSession?.user || null,
  profile: cachedSession?.profile || null,
  profiles: [],
  invitations: [],
  notifications: [],
  matches: false,
  directoryLoaded: false,
  viewProfile: null,
  teams: [],
  teamRequests: [],
  savedTeams: [],
  links: {},
};
let communitySuggestionsPending = false;
let connectionRevision = 0;
let connectionPeople = [], connectionPageNumber = 1;
let requestVersion = 0,
  routeVersion = 0,
  teamVersion = 0,
  polling = false,
  toastTimer,
  searchTimer,
  authMode = "login",
  afterAuth = null,
  editingTeam = null,
  deleteAction = null,
  editorOwner = null;
const csv = (value) =>
  value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
const requestApi = createRequest(() => state.token, () => clearSession());
const api = createApiClient(requestApi, () => state.token);
let adaptivePoller = null;
const send = (path, body = {}, method = "POST") =>
  api(path, { method, body: JSON.stringify(body) });
function toast(message) {
  $("toast").textContent = message;
  $("toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("toast").hidden = true), 4000);
}
function renderAccount() {
  if (state.token && state.user)
    storage.set(SESSION_KEY, JSON.stringify({ token: state.token, user: state.user, profile: state.profile }));
  const quickProfile = document.querySelector('[data-mobile-action="profile"]');
  if (quickProfile) quickProfile.textContent = state.user ? "My Profile" : "Sign In / Sign Up";
  $("account").hidden = !state.user;
  $("open-auth").hidden = !!state.user;


  $("create-profile").hidden = !state.user;
  $("connections-section").hidden = location.pathname !== "/connections";
  $("connections-tools").hidden = !state.user;
  $("connections-pagination").hidden = !state.user || connectionPeople.length === 0;
  if (!state.user) $("connections").innerHTML = '<button data-auth-open>Sign In / Sign Up</button>';
  $("my-teams-label").hidden = !state.user;
  const name = state.profile?.fullName || state.user?.name;
  $("account-name").textContent = name?.split(" ")[0] || "Account";
  const image = state.profile?.avatar || state.user?.avatar;
  $("avatar").hidden = !image;
  $("account-initial").hidden = !!image;
  $("account-initial").textContent = (name || "R")
    .charAt(0)
    .toUpperCase();
  if (image) $("avatar").src = image;
  $("create-profile").textContent = state.profile
    ? "Edit Profile"
    : "Create Profile";
}
function clearSession(persist = true) {
  connectionPeople = []; connectionPageNumber = 1; $("connections-search").value = "";
  api.clear();
  social.reset();
  readiness.reset();
  state.teamRequests = [];
  state.token = null;
  state.user = null;
  state.profile = null;
  state.invitations = [];
  state.notifications = [];
  state.savedTeams = [];
  state.teams = [];
  $("account-menu").open = false;
  if (persist) {
    storage.set(TOKEN_KEY, null);
    storage.set(SESSION_KEY, null);
  }
  editorOwner = null;
  for (const id of [
    "notifications",
    "remove-connection",
    "profile-dialog",
    "project-publish-dialog",
    "team-dialog",
    "delete-dialog",
    "community-dialog",
    "community-created",
  ])
    $(id).close();
  $("profile-form").reset();
  $("skill-rows").replaceChildren();
  $("project-rows").replaceChildren();
  $("notification-list").replaceChildren();
  $("connections").replaceChildren();
  $("unread").textContent = "0";
  window.google?.accounts?.id.disableAutoSelect();
  renderAccount();
  renderProfiles();
  renderViewedProfile();
  renderTeams();
  if (location.pathname === "/projects") void loadContent();
  if (["/teams", "/saved-teams", "/my-teams"].includes(location.pathname)) void loadTeams();
}
async function hydrate() {
  const token = state.token;
  const user = await validateSession(api, () => token === state.token, clearSession);
  if (!user || token !== state.token) return;
  state.user = user;
  adaptivePoller?.wake();
  renderAccount();
  void social.restore();
  const profile = await api("/profiles/me");
  if (token !== state.token) return;
  state.profile = profile;
  renderAccount();
  renderProfiles();
  renderViewedProfile();
  const savedTeams = await api("/teams/saved");
  if (token !== state.token) return;
  state.savedTeams = savedTeams;
  if (location.pathname === "/projects") void loadContent();
  if (["/teams", "/saved-teams", "/my-teams"].includes(location.pathname)) await loadTeams();
  await refreshNotifications();
}
async function signedIn(result) {
  state.token = result.token;
  state.user = result.user;
  state.profile = null;
  renderAccount();
  storage.set(TOKEN_KEY, result.token);
  $("auth-dialog").close();
  $("auth-form").elements.password.value = "";
  toast("Signed in successfully.");
  await hydrate().catch(error => toast(error.message));
  const action = afterAuth;
  afterAuth = null;
  if (action) action();
}
let verificationEmail = "", resetEmail = "", authRevision = 0, resendUntil = 0, resendTimer;
function verificationCountdown(seconds = 45, mode = "verify") {
  resendUntil = Date.now() + seconds * 1000;
  clearInterval(resendTimer);
  const tick = () => {
    if (authMode !== mode || !$("auth-dialog").open) { clearInterval(resendTimer); return; }
    const remaining = Math.max(0, Math.ceil((resendUntil - Date.now()) / 1000));
    $("resend-code").disabled = remaining > 0;
    const clock = `${String(Math.floor(remaining / 60)).padStart(2, '0')}:${String(remaining % 60).padStart(2, '0')}`;
    $("resend-code").textContent = mode === 'reset'
      ? (remaining ? `Didn't get the email? Resend in ${clock}` : "Didn't get the email? Resend code")
      : (remaining ? `Resend OTP in ${remaining}s` : "Resend OTP");
    if (!remaining) clearInterval(resendTimer);
  };
  tick(); if (resendUntil > Date.now()) resendTimer = setInterval(tick, 1000);
}
function beginVerification(email) {
  verificationEmail = email;
  setAuthMode("verify");
  const [local, domain] = email.split("@");
  $("auth-message").textContent = `Enter the code sent to ${local.slice(0, 1)}${"•".repeat(5)}@${domain}. It expires in 10 minutes.`;
  verificationCountdown(); $("auth-form").elements.otp.focus();
}
function setPasswordVisible(visible = false) {
  $('auth-form').elements.password.type = visible ? 'text' : 'password';
  const button = $('password-toggle');
  button.setAttribute('aria-label', visible ? 'Hide password' : 'Show password');
  button.setAttribute('aria-pressed', String(visible));
  button.querySelector('[data-password-eye]').toggleAttribute('hidden', visible);
  button.querySelector('[data-password-eye-off]').toggleAttribute('hidden', !visible);
}
$('password-toggle').onclick = () => setPasswordVisible($('auth-form').elements.password.type === 'password');
function setAuthMode(mode) {
  setPasswordVisible(false);
  authRevision++;
  authMode = mode;
  const form = $("auth-form"),
    registration = mode === "register",
    verifying = mode === "verify",
    reset = mode === "reset" || verifying,
    forgot = mode === "forgot";
  $("auth-title").textContent = {
    login: "Welcome back",
    register: "Join the builders",
    forgot: "Reset your password",
    reset: "Check your inbox",
    verify: "Verify your email",
  }[mode];
  $("auth-methods").hidden = forgot || reset;
  $("auth-name-label").hidden = !registration;
  form.elements.fullName.disabled = !registration;
  form.elements.fullName.required = registration;
  $("auth-otp-label").hidden = !reset;
  form.elements.otp.disabled = !reset;
  form.elements.otp.required = reset;
  form.elements.email.closest("label").hidden = verifying;
  form.elements.email.disabled = verifying;
  form.elements.email.readOnly = mode === "reset";
  $("auth-spam-hint").hidden = mode !== "reset";
  form.elements.otp.value = "";
  $("auth-otp-label").firstChild.textContent = verifying ? "6-digit verification code" : "6-digit reset code";
  $("auth-password-label").hidden = forgot || verifying;
  form.elements.password.disabled = forgot || verifying;
  form.elements.password.required = !forgot && !verifying;
  form.elements.password.autocomplete =
    mode === "login" ? "current-password" : "new-password";
  form.elements.password.value = "";
  $("auth-submit").textContent = {
    login: "Sign In",
    register: "Create account",
    forgot: "Send reset code",
    reset: "Update password",
    verify: "Verify & sign in",
  }[mode];
  $("forgot-password").hidden = forgot || reset;
  $("auth-back").hidden = !forgot && !reset;
  $("resend-code").hidden = !reset;
  $("resend-code").disabled = false;
  $("resend-code").textContent = "Request another code";
  clearInterval(resendTimer);
  $("auth-error").textContent = "";
  $("auth-message").textContent = "";
  document
    .querySelectorAll("[data-auth-mode]")
    .forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.authMode === mode)),
    );
}
function openAuth(next) {
  afterAuth = next || null;
  setAuthMode("login");
  $("auth-dialog").showModal();
  void setupGoogle();
  $("auth-form").elements.email.focus();
}
$("open-auth").onclick = () => openAuth();
$("forgot-password").onclick = () => setAuthMode("forgot");
$("auth-back").onclick = () => setAuthMode("login");
$("auth-dialog").addEventListener('close', () => { setPasswordVisible(false); clearInterval(resendTimer); authRevision++; });
$("resend-code").onclick = async () => {
  if ($("resend-code").disabled) return;
  if (authMode === 'reset') {
    const revision = authRevision;
    $("resend-code").disabled = true;
    $("resend-code").textContent = 'Sending code...';
    $("auth-error").textContent = ''; $("auth-message").textContent = '';
    try {
      const result = await send('/auth/forgot-password', { email: resetEmail });
      if (revision !== authRevision || !$("auth-dialog").open) return;
      $("auth-form").elements.otp.value = '';
      $("auth-message").textContent = `A new 6-digit reset code has been sent to ${resetEmail}.`;
      verificationCountdown(result.retryAfter || 90, 'reset');
    } catch (error) {
      if (revision !== authRevision || !$("auth-dialog").open) return;
      $("auth-error").textContent = error.message;
      verificationCountdown(error.status === 429 ? error.retryAfter || 90 : 0, 'reset');
    }
    return;
  }
  if (authMode !== "verify") return;
  $("resend-code").disabled = true;
  try { await send("/auth/resend-verification", { email: verificationEmail }); verificationCountdown(); $("auth-error").textContent = ""; }
  catch (error) { $("auth-error").textContent = error.message; if (error.status === 429) verificationCountdown(); else $("resend-code").disabled = false; }
};
document
  .querySelectorAll("[data-auth-mode]")
  .forEach((b) => (b.onclick = () => setAuthMode(b.dataset.authMode)));
$("auth-form").onsubmit = async (event) => {
  event.preventDefault();
  setPasswordVisible(false);
  const values = Object.fromEntries(new FormData(event.target));
  const revision = authRevision;
  $("auth-submit").disabled = true;
  $("auth-error").textContent = "";
  try {
    const endpoint = {
      login: "login",
      register: "register",
      forgot: "forgot-password",
      reset: "reset-password",
      verify: "verify-email",
    }[authMode];
    if (authMode === "verify") values.email = verificationEmail;
    const result = await send(`/auth/${endpoint}`, values);
    if (revision !== authRevision || !$("auth-dialog").open) return;
    if (authMode === "register") { beginVerification(result.email); return; }
    if (authMode === "forgot") {
      resetEmail = values.email.trim().toLowerCase();
      setAuthMode("reset");
      verificationCountdown(result.retryAfter || 90, "reset");
      $("auth-message").textContent = result.message;
      $("auth-form").elements.otp.focus();
    } else if (authMode === "reset") {
      setAuthMode("login");
      $("auth-message").textContent = result.message;
    } else await signedIn(result);
  } catch (error) {
    if (revision !== authRevision || !$("auth-dialog").open) return;
    if (authMode === "forgot" && error.status === 429) {
      resetEmail = values.email.trim().toLowerCase(); setAuthMode("reset");
      verificationCountdown(error.retryAfter || 90, "reset");
    }
    if (error.code === "EMAIL_NOT_VERIFIED") beginVerification(error.email);
    else $("auth-error").textContent = error.message;
  } finally {
    $("auth-submit").disabled = false;
  }
};
let googleLoading = false;
let googleInitialized = false;
async function setupGoogle() {
  if (googleLoading) return;
  googleLoading = true;
  $("google-signin").textContent = "Loading Google sign-in…";
  const deadline = Date.now() + 10000;
  try {
    const { googleClientId, links } = await requestApi("/config", { signal: AbortSignal.timeout(8000) });
    state.links = links || {};
    for (const anchor of document.querySelectorAll("[data-social]")) {
      const url = state.links[anchor.dataset.social];
      if (url) {
        anchor.href = url;
        anchor.target = "_blank";
        anchor.rel = "noopener noreferrer";
        anchor.removeAttribute("data-route");
      }
    }
    if (location.pathname.startsWith("/resources/")) loadContent();
    if (!googleClientId)
      throw new Error("Google sign-in is unavailable. Use email below.");
    await new Promise((resolve, reject) => {
      const timer = setInterval(() => {
        if (window.google?.accounts?.id) {
          clearInterval(timer);
          resolve();
        } else if (Date.now() >= deadline) {
          clearInterval(timer);
          reject(
            new Error(
              "Google could not load. Email sign-in is available below.",
            ),
          );
        }
      }, 100);
    });
    if (!googleInitialized) {
      google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async ({ credential }) => {
          try {
            await signedIn(await send("/auth/google", { credential }));
          } catch (error) {
            $("auth-error").textContent = error.message;
          }
        },
      });
      googleInitialized = true;
    }
    if (!$("auth-dialog").open) { $("google-signin").textContent = "Google sign-in ready."; return; }
    $("google-signin").replaceChildren();
    google.accounts.id.renderButton($("google-signin"), {
      theme: "outline",
      size: "large",
      shape: "pill",
      text: "continue_with",
    });
    await new Promise((resolve, reject) => {
      const timer = setInterval(() => {
        if ($('google-signin').querySelector('iframe, [role="button"]') || !$('auth-dialog').open) { clearInterval(timer); resolve(); }
        else if (Date.now() >= deadline) { clearInterval(timer); reject(new Error('Google button unavailable.')); }
      }, 100);
    });
  } catch (error) {
    $("google-signin").textContent = "Google sign-in could not load. Use email below or retry.";
    const retry = document.createElement('button');
    retry.type = 'button'; retry.textContent = 'Retry Google sign-in';
    retry.onclick = () => {
      if (!window.google?.accounts?.id) {
        document.querySelector('script[src="https://accounts.google.com/gsi/client"]')?.remove();
        const script = document.createElement('script'); script.src = 'https://accounts.google.com/gsi/client'; script.async = true; document.head.append(script);
      }
      void setupGoogle();
    };
    $("google-signin").append(retry);
  } finally { googleLoading = false; }
}
$("signout").onclick = async () => {
  try {
    await send("/auth/logout");
    clearSession();
    toast("Signed out.");
  } catch (error) {
    clearSession();
    toast(
      "Signed out on this device. Server session revocation could not be confirmed.",
    );
  }
};
function applyTheme(theme) {
  document.documentElement.classList.toggle("dark", theme === "dark");

  $("theme-toggle").setAttribute(
    "aria-label",
    `Switch to ${theme === "dark" ? "light" : "dark"} theme`,
  );
  $("theme-toggle").setAttribute("aria-pressed", String(theme === "dark"));
}
applyTheme(storage.get("reconnect_theme") || "light");
$("theme-toggle").onclick = () => {
  const theme = document.documentElement.classList.contains("dark") ? "light" : "dark";
  applyTheme(theme);
  storage.set("reconnect_theme", theme);
};
function navigate(url) {
  state.contentPageNumber = 1;
  history.pushState({}, "", url);
  renderRoute();
}
function renderViewedProfile() {
  if (state.viewProfile && !$("public-view").hidden)
    $("public-view").innerHTML = publicProfile(state.viewProfile, state);
}
async function loadContent() {
  const version = routeVersion,
    path = (location.pathname.startsWith("/community/join/") || location.pathname === "/communities") ? "/projects" : location.pathname;
  $("content-view").innerHTML = '<p role="status">Loading…</p>';
  try {
    const paged = ['/showcase', '/projects', '/hubs', '/calendar', '/mentorship'].includes(path);
    let emptyShowcase = false;
    const contentApi = async endpoint => {
      const result = await api(`${endpoint}${endpoint.includes('?') ? '&' : '?'}page=${state.contentPageNumber || 1}`);
      if (path === '/showcase') emptyShowcase = result.items.length === 0;
      return result;
    };
    const { contentPage } = await import("./content.js");
    if (version !== routeVersion) return;
    const html = await contentPage(path, { api: paged ? contentApi : api, state, health: refreshHealth });
    if (version !== routeVersion) return;
    if (path === '/showcase' && emptyShowcase && state.contentPageNumber > 1) { state.contentPageNumber--; return loadContent(); }
    $('content-view').innerHTML = html + (paged && path !== '/showcase' ? `<nav class="pagination" aria-label="Results pages"><button data-content-page="-1" ${(state.contentPageNumber || 1) === 1 ? 'disabled' : ''}>Previous</button><span>Page ${state.contentPageNumber || 1}</span><button data-content-page="1">Next</button></nav>` : '');
    if (path === "/projects" && state.user && !communitySuggestionsPending) {
      communitySuggestionsPending = true;
      api("/communities/suggestions").then(matches => {
        if (version !== routeVersion || !state.user) return;
        for (const match of matches) {
          const button = document.querySelector(`[data-open-community="${CSS.escape(String(match.communityId))}"]`);
          if (button && !button.parentElement.querySelector(".recommended-label")) button.insertAdjacentHTML("afterend", '<p class="eyebrow recommended-label">Recommended for you</p>');
        }
      }).catch(() => {}).finally(() => { communitySuggestionsPending = false; });
    }
    const heading = $("content-view").querySelector("h1");
    if (heading) document.title = heading.textContent + " — Reconnect";
  } catch (error) {
    if (version === routeVersion)
      $("content-view").innerHTML =
        '<div class="empty"><h1>Could not load this page</h1><p>' +
        escape(error.message) +
        "</p><button data-refresh-content>Try again</button></div>";
  }
}
async function refreshHealth() {
  let health;
  try {
    health = await api("/health");
    if (!health.status) throw Error("Unsupported health response");
  } catch {
    health = {
      status: "unavailable",
      services: { api: "unavailable" },
      checkedAt: new Date().toISOString(),
    };
  }
  $("system-status").dataset.status = health.status === "unavailable" ? "unavailable" : "operational";
  $("system-status-label").textContent =
    health.status !== "unavailable" ? "All Systems Operational" : "Temporarily unavailable";
  return health;
}
async function renderRoute() {
  const version = ++routeVersion,
    path = (location.pathname.startsWith("/community/join/") || location.pathname === "/communities") ? "/projects" : location.pathname;
  const profileId = path.match(/^\/profile\/([^/]+)$/)?.[1];
  const teams = ["/teams", "/saved-teams", "/my-teams"].includes(path),
    home = ["/", "/builders", "/match"].includes(path),
    content = !home && !teams && !profileId && path !== "/connections";
  $("connections-section").hidden = path !== "/connections";
  $("home-view").hidden = !home;
  $("public-view").hidden = !profileId;
  $("teams-view").hidden = !teams;
  $("content-view").hidden = !content;
  const canonicalPath = path === '/builders' ? '/' : path;
  const canonicalUrl = new URL(canonicalPath, 'https://reconnect-network.vercel.app').href;
  document.querySelector('link[rel="canonical"]').href = canonicalUrl;
  document.querySelector('meta[property="og:url"]').content = canonicalUrl;
  document.querySelector('meta[name="robots"]').content =
    ['/connections', '/messages', '/my-teams', '/saved-teams', '/match'].includes(path) ? 'noindex, follow' : 'index, follow';
  document.body.classList.toggle("match-view", path === "/match");
  $("primary-links").classList.remove("mobile-open");
  $("mobile-menu-toggle").setAttribute("aria-expanded", "false");
  $("account-menu").open = false;
  const active =
    path === "/connections" ? "connections" : path === "/match"
      ? "match"
      : teams
        ? "teams"
        : ["/projects", "/showcase"].includes(path)
          ? "projects"
          : home || profileId
            ? "explore"
            : "";
  document.querySelectorAll("[data-nav]").forEach((a) => {
    if (a.dataset.nav === active) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  state.viewProfile = null;
  if (profileId) {
    $("public-view").innerHTML =
      '<p role="status">Loading builder profile…</p>';
    try {
      const profile = await api("/profiles/" + encodeURIComponent(profileId));
      if (version !== routeVersion) return;
      state.viewProfile = profile;
      renderViewedProfile();
      document.title = profile.fullName + " — Reconnect";
    } catch (error) {
      if (version === routeVersion)
        $("public-view").innerHTML =
          '<div class="empty"><h1>Profile unavailable</h1><p>' +
          escape(error.message) +
          '</p><a href="/" data-route>Explore builders</a></div>';
    }
  } else if (path === "/connections") {
    document.title = "My Connections — Reconnect";
    if (state.user) await refreshNotifications();
    else $("connections").innerHTML = '<button data-auth-open>Sign In / Sign Up</button>';
  } else if (content) await loadContent();
  else {
    document.title = teams
      ? "Teams & Hackathons — Reconnect"
      : "Reconnect — Find Builders & Hackathon Partners";
    if (teams) {
      $("teams-view").querySelector("h1").textContent =
        path === "/my-teams" ? "My Teams" : path === "/saved-teams" ? "Saved Teams" : "Teams & Hackathons";
      $("team-view-filter").closest("label").hidden =
        ["/my-teams", "/saved-teams"].includes(path) || !state.user;
      await loadTeams();
    } else { if (!state.directoryLoaded) await loadProfiles(); if (location.hash === "#discovery") $("discovery").scrollIntoView(); }
  }
  if (!location.hash) window.scrollTo(0, 0);
}
window.addEventListener("popstate", renderRoute);
document.addEventListener("click", (event) => {
  const a = event.target.closest("a[data-route]");
  if (
    !a ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    event.altKey ||
    event.button !== 0
  )
    return;
  event.preventDefault();
  navigate(a.getAttribute("href"));
});
function renderProfiles() {
  if (!state.directoryLoaded && !state.savedBuildersOnly) return;
  const profiles = state.savedBuildersOnly ? shortlist.list(state.user?.id, 'builders') : state.profiles;
  if (state.savedBuildersOnly) {
    $('directory-status').textContent = `${profiles.length} saved builders on this browser (snapshots; open a profile for current details).`;
    $('profiles-more').hidden = true;
  }
  if (profiles.length) {
    $("profiles").innerHTML = profiles
      .map((p) => profileCard(p, state))
      .join("");
    return;
  }
  if (state.savedBuildersOnly) { $('profiles').innerHTML = '<p class="empty">No saved builders yet. Bookmark a builder to shortlist them here.</p>'; return; }
  const filtered = [
    "search",
    "filter-skill",
    "filter-college",
    "filter-available",
  ].some((id) => $(id).value.trim());
  $("profiles").innerHTML =
    `<div class="empty"><h3>${state.matches ? "No complementary builders found yet." : filtered ? "No builders match these filters." : "No builders registered yet."}</h3><p>${state.matches ? "Check back as more builders join." : filtered ? "Try broader filters or explore all builders." : "Be the first to publish a profile and let your work speak."}</p><button data-edit-profile>${state.profile ? "Edit Profile" : "Create Profile"} ↗</button></div>`;
}
let profilePage = 1;
$('profiles').insertAdjacentHTML('afterend', '<button id="profiles-more" hidden>Load more builders</button>');
$('profiles-more').onclick = () => loadProfiles(true);
async function loadProfiles(append = false) {
  append = append === true;
  const nextPage = append ? profilePage + 1 : 1;
  const version = ++requestVersion;
  state.matches = false;
  $("directory-status").textContent = "Loading builders…";
  const query = new URLSearchParams({
    page: String(nextPage),
    search: $("search").value.trim(),
    skill: $("filter-skill").value.trim(),
    college: $("filter-college").value.trim(),
  });
  if ($("filter-available").value)
    query.set("available", $("filter-available").value);
  try {
    const profiles = await api(`/profiles?${query}`);
    if (version !== requestVersion) return;
    state.profiles = append ? [...state.profiles, ...profiles] : profiles;
    profilePage = nextPage; $("profiles-more").hidden = profiles.length < 30;
    state.directoryLoaded = true;
    renderProfiles();
    if (!state.savedBuildersOnly) $("directory-status").textContent =
      `${state.profiles.length} builder${state.profiles.length === 1 ? "" : "s"} found`;
  } catch (error) {
    if (version !== requestVersion) return;
    state.directoryLoaded = false;
    $("directory-status").textContent = "Directory unavailable";
    $("profiles").innerHTML =
      `<div class="empty"><h3>We couldn’t load the directory.</h3><p>${escape(error.message)}</p><button id="retry">Try again</button></div>`;
    $("retry").onclick = loadProfiles;
  }
}
function queueSearch(source) {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    if (location.pathname !== "/") navigate("/#discovery");
    loadProfiles();
  }, 300);
}
for (const id of ["search", "filter-skill", "filter-college"])
  $(id).oninput = () => queueSearch(id);
$("filter-available").onchange = debounce(() => loadProfiles());
$("search-form").onsubmit = (e) => {
  e.preventDefault();
  clearTimeout(searchTimer);
  loadProfiles();
  $("discovery").scrollIntoView();
};
async function match() {
  if (!state.user) return openAuth(match);
  if (!state.profile) {
    toast("Publish a profile so we can match your skills.");
    return openProfile();
  }
  state.savedBuildersOnly = false; $("saved-builders").setAttribute("aria-pressed", "false");
  navigate("/match");
  const version = ++requestVersion;
  $("match").disabled = true;
  $("nav-match").disabled = true;
  $("directory-status").textContent = "Finding complementary skills…";
  try {
    const matches = await send("/match");
    if (version !== requestVersion) return;
    $("profiles-more").hidden = true;
    state.matches = true;
    state.profiles = matches;
    state.directoryLoaded = true;
    renderProfiles();
    $("directory-status").textContent =
      `${matches.length} complementary matches`;
  } catch (error) {
    if (version === requestVersion)
      $("directory-status").textContent = error.message;
  } finally {
    $("match").disabled = false;
    $("nav-match").disabled = false;
  }
}
$("match").onclick = $("nav-match").onclick = match;
function awaitHeroSearch() {
  navigate("/#discovery");
  $("search").focus();
}
function openProfile() {
  if (!state.user) return openAuth(openProfile);
  const form = $("profile-form");
  if (editorOwner !== state.user.id) {
    form.reset();
    const p = state.profile || {
      fullName: state.user.name,
      avatar: state.user.avatar,
    };
    for (const key of [
      "fullName",
      "avatar",
      "headline",
      "about",
      "proofOfWork",
      "resumeUrl",
      "githubUrl",
      "linkedinUrl",
      "leetcodeUrl",
      "portfolioUrl",
    ])
      form.elements[key].value = p[key] || "";
    for (const key of ["institution", "degree", "department", "batchYear"])
      form.elements[key].value = p.college?.[key] || "";
    form.elements.interests.value = p.interests?.join(", ") || "";
    form.elements.domains.value =
      p.hackathonAvailability?.domains?.join(", ") || "";
    form.elements.available.checked = !!p.hackathonAvailability?.available;
    form.elements.roles.value =
      p.hackathonAvailability?.roles?.join(", ") || "";
    form.elements.mentorshipAvailable.checked = !!p.mentorshipAvailable;
    $("skill-rows").innerHTML = (p.skills || []).map(skillRow).join("");
    $("project-rows").innerHTML = (p.projects || []).map(projectRow).join("");
    editorOwner = state.user.id;
  }
  $("profile-error").textContent = "";
  $("photo-preview").innerHTML = avatar({ avatar: form.elements.avatar.value, fullName: form.elements.fullName.value });
  $("profile-dialog").showModal();
  form.elements.fullName.focus();
}
$("create-profile").onclick = openProfile;
$("my-profile").onclick = () =>
  state.profile ? navigate(`/profile/${state.profile._id}`) : openProfile();
$("add-skill").onclick = () => {
  if ($("skill-rows").children.length >= 40)
    return toast("You can add up to 40 skills.");
  $("skill-rows").insertAdjacentHTML("beforeend", skillRow());
  $("skill-rows").lastElementChild.querySelector("input").focus();
};
$("add-project").onclick = () => {
  if ($("project-rows").children.length >= 20)
    return toast("You can add up to 20 projects.");
  $("project-rows").insertAdjacentHTML("beforeend", projectRow());
  $("project-rows").lastElementChild.querySelector("input").focus();
};
$("profile-dialog").addEventListener("click", async e => {
  const button = e.target.closest('[data-remove-row]'); if (!button) return;
  const row = button.closest('.repeater'), token = state.token;
  const name = row.querySelector('[data-field="title"], [data-field="name"]')?.value || 'untitled draft item';
  if (await confirmRemoval(name, 'This removes the item from your profile draft. Save the profile to publish this change.') && token === state.token && row.isConnected) row.remove();
});
$("profile-form").onsubmit = async (event) => {
  event.preventDefault();
  const values = Object.fromEntries(new FormData(event.target));
  values.college = {};
  for (const key of ["institution", "degree", "department", "batchYear"]) {
    values.college[key] = values[key];
    delete values[key];
  }
  values.skills = [...document.querySelectorAll(".skill-row")].map((row) =>
    Object.fromEntries(
      [...row.querySelectorAll("[data-field]")].map((el) => [
        el.dataset.field,
        el.value,
      ]),
    ),
  );
  values.projects = [...event.target.querySelectorAll(".project-row")].map(
    (row) => {
      const p = Object.fromEntries(
        [...row.querySelectorAll("[data-field]")].map((el) => [
          el.dataset.field,
          el.value,
        ]),
      );
      p.techStack = csv(p.techStack);
      return p;
    },
  );
  values.interests = csv(values.interests);
  values.hackathonAvailability = {
    available: event.target.elements.available.checked,
    domains: csv(values.domains),
    roles: csv(values.roles),
  };
  values.mentorshipAvailable =
    event.target.elements.mentorshipAvailable.checked;
  delete values.roles;
  delete values.available;
  delete values.domains;
  $("publish").disabled = true;
  $("profile-error").textContent = "";
  try {
    values.avatar = await compressStoredPhoto(values.avatar);
    state.profile = await send("/profiles", values);
    editorOwner = null;
    state.user.name = state.profile.fullName;
    state.user.avatar = state.profile.avatar;
    renderAccount();
    $("profile-dialog").close();
    toast("Profile published.");
    loadProfiles();
    navigate(`/profile/${state.profile._id}`);
  } catch (error) {
    $("profile-error").textContent = error.message;
  } finally {
    $("publish").disabled = false;
  }
};
function askDelete(title, description, action) {
  const token = state.token;
  deleteAction = () => { if (token !== state.token) throw Error("Your session changed. Reopen the confirmation."); return action(); };
  $("delete-title").textContent = title;
  $("delete-description").textContent = description;
  $("delete-error").textContent = "";
  $("delete-dialog").showModal();
  $("delete-dialog").querySelector('[data-close="delete-dialog"]').focus();
}
$("confirm-delete").onclick = async () => {
  $("confirm-delete").disabled = true;
  try {
    await deleteAction();
    $("delete-dialog").close();
  } catch (error) {
    $("delete-error").textContent = error.message;
  } finally {
    $("confirm-delete").disabled = false;
  }
};
document.addEventListener("click", async (event) => {
  if (event.target.closest("[data-edit-profile]")) return openProfile();
  if (event.target.closest("[data-delete-profile]"))
    return askDelete(
      `Delete ${state.profile?.fullName || "your public profile"}?`,
      "This removes your published profile and closes your team listings. Your account and existing connections remain.",
      async () => {
        await api(`/profiles/${state.profile._id}`, { method: "DELETE" });
        state.profile = null;
        editorOwner = null;
        renderAccount();
        loadProfiles();
        navigate("/#discovery");
        toast("Profile deleted.");
      },
    );
  const button = event.target.closest("[data-invite]");
  if (!button) return;
  await connectBuilder(button);
});
async function connectBuilder(button) {
  if (button.dataset.incoming) return openNotifications();
  if (!state.user) { const owner = button.dataset.invite; return openAuth(() => connectBuilder({ dataset: { invite: owner } })); }
  if (!state.profile) {
    toast("Publish your profile before connecting.");
    return openProfile();
  }
  const note = await social.requestNote(state.profiles.find(p => p.userId === button.dataset.invite) || state.viewProfile || {});
  if (note === null) return;
  button.disabled = true;
  try {
    state.invitations.push(
      await send("/invitations", { receiverId: button.dataset.invite, note }),
    );
    renderProfiles();
    renderViewedProfile();
    renderTeams();
    void readiness.refreshProfile();
    toast("Invitation sent.");
    if (location.pathname === "/showcase") void loadContent();
  } catch (error) {
    toast(error.message);
    button.disabled = false;
    if (error.status === 409) {
      await refreshNotifications();
      renderTeams();
    }
  }
}
let notificationPage = 1;
$('notification-list').insertAdjacentHTML('afterend', '<button id="notifications-more" hidden>Load older notifications</button>');
$('notifications-more').onclick = async () => {
  const button = $('notifications-more'), token = state.token; button.disabled = true;
  try {
    const next = await api(`/notifications?page=${notificationPage + 1}`);
    if (token !== state.token) return;
    notificationPage++; state.notifications = [...new Map([...state.notifications, ...next].map(n => [n._id, n])).values()];
    const unread = next.filter(n => !n.read).map(n => n._id);
    if (unread.length) {
      await send('/notifications/read', { ids: unread }); if (token !== state.token) return;
      subtractReadNotifications(unread);
      state.notifications.forEach(n => { if (unread.includes(n._id)) n.read = true; });
      state.unreadNotifications = Math.max(0, (state.unreadNotifications || 0) - unread.length);
    }
    renderNotifications(); button.hidden = next.length < 30;
  } catch (error) { toast(error.message); } finally { button.disabled = false; }
};
function subtractReadNotifications(ids) {
  const count = state.notifications.filter(n => ids.includes(n._id) && !n.read && !(n.type === 'invitation' && n.invitationId?.status === 'pending')).length;
  state.unreadNonPendingNotifications = Math.max(0, (state.unreadNonPendingNotifications || 0) - count);
}
function renderNotifications() {
  const pending = state.pendingIncomingInvitations ?? state.invitations.filter(i => i.receiverId === state.user?.id && i.status === 'pending').length;
  const unread = state.unreadNonPendingNotifications ?? state.notifications.filter(n => !n.read && !(n.type === 'invitation' && n.invitationId?.status === 'pending')).length;
  $("unread").textContent = pending + unread;
  $("notifications-toggle").setAttribute(
    "aria-label",
    `Notifications: ${$("unread").textContent} pending or unread`,
  );
  $("notification-list").innerHTML = state.notifications.length
    ? state.notifications
        .map(
          (n) => n.type === "team_join_request" ? `<article class="notification"><p>${escape(n.message)}</p>${n.status === "pending" ? `<button class="primary" data-response="accept" data-id="${n._id}">Accept</button><button data-response="decline" data-id="${n._id}">Decline</button>` : `<span class="muted">${escape(n.status)}</span>`}</article>` : n.type === "team_join_result" ? `<article class="notification"><p>${escape(n.message)}</p><a href="/my-teams" data-route>My Teams</a></article>` : n.type === "team_invite" ? `<article class="notification"><p>${escape(n.message)}</p>${n.status === "pending" ? `<button class="primary" data-team-response="accept" data-id="${n._id}">Join Team</button><button data-team-response="decline" data-id="${n._id}">Decline</button>` : `<span class="muted">${escape(n.status)}</span>`}</article>` : n.type === "community" ? `<article class="notification"><p>${escape(n.message)}</p><button class="primary" data-join-community="${escape(n.inviteCode)}">Join Community</button></article>` :
            `<article class="notification"><p><strong>${escape(n.senderId?.name || "A builder")}</strong> ${n.type === "invitation" ? "invited you to connect." : `${n.type === "accepted" ? "accepted" : "declined"} your invitation.`}</p>${n.note ? `<p class="preserve-lines">${escape(n.note)}</p>` : ""}<time>${escape(new Date(n.createdAt).toLocaleString())}</time>${n.type === "invitation" && n.invitationId?.status === "pending" ? `<button class="primary" data-response="accept" data-id="${n._id}">Accept</button><button data-response="decline" data-id="${n._id}">Decline</button>` : `<span class="muted">${escape(n.invitationId?.status || n.type)}</span>`}</article>`,
        )
        .join("")
    : '<p class="muted">No notifications yet. Invitations will appear here.</p>';
  [...$('notification-list').querySelectorAll('.notification')].forEach((article, i) => {
    const n = state.notifications[i], badge = document.createElement('span'); badge.className = 'tag';
    badge.textContent = ({ invitation: 'Connection Invite', team_invite: 'Team Invite', team_join_request: 'Team Join Request', accepted: 'Accepted', rejected: 'Declined' })[n.type] || (n.status === 'accepted' ? 'Accepted' : 'System');
    article.prepend(badge);
  });
}
function renderConnections() {
  const result = connectionPage(connectionPeople, $('connections-search').value, connectionPageNumber);
  connectionPageNumber = result.page;
  const html = result.items.map(connectionRow).join('') || `<p class="muted">${connectionPeople.length ? 'No matching connections. Try another search.' : 'Accepted connections will appear here.'}</p>`;
  if ($('connections').innerHTML !== html) $('connections').innerHTML = html;
  $('connections-count').textContent = `${result.total} of ${connectionPeople.length} connections`;
  $('connections-page').textContent = `Page ${result.page} of ${result.pages}`;
  $('connections-prev').disabled = result.page === 1;
  $('connections-next').disabled = result.page === result.pages;
  $('connections-pagination').hidden = !state.user || result.total === 0;
}
$('connections-search').oninput = () => { connectionPageNumber = 1; renderConnections(); };
$('connections-prev').onclick = () => { connectionPageNumber--; renderConnections(); };
$('connections-next').onclick = () => { connectionPageNumber++; renderConnections(); };
let notificationSync = null;
function refreshNotifications() {
  // A response action must refresh after any older poll, never skip its refresh.
  const task = (notificationSync || Promise.resolve()).then(fetchNotifications);
  notificationSync = task;
  return task.finally(() => { if (notificationSync === task) notificationSync = null; });
}
async function fetchNotifications() {
  if (!state.user || polling) return;
  polling = true;
  const token = state.token;
  try {
    const revision = connectionRevision;
    const { notifications, invitations, connections, ...summary } = await api('/social/sync', { fresh: true });
    if (token !== state.token || revision !== connectionRevision) return;
    state.unreadNotifications = summary.unreadNotifications;
    state.pendingIncomingInvitations = summary.pendingIncomingInvitations;
    state.unreadNonPendingNotifications = summary.unreadNonPendingNotifications;
    social.acceptSync(summary);
    state.notifications = notifications; notificationPage = 1; $("notifications-more").hidden = notifications.length < 30;
    state.invitations = invitations;
    renderNotifications();
    renderProfiles();
    renderViewedProfile();
    $("notification-status").textContent =
      "";
    connectionPeople = connections;
    renderConnections();
  } catch (error) {
    $("notification-status").textContent =
      `Could not refresh: ${error.message}`;
  } finally {
    polling = false;
  }
}
async function openNotifications() {
  $("notifications").showModal();
  $("notifications-toggle").setAttribute("aria-expanded", "true");
  await refreshNotifications();
  const ids = state.notifications
    .filter((n) => !n.read)
    .map((n) => n._id)
    .slice(0, 200);
  if (ids.length)
    try {
      await send("/notifications/read", { ids });
      state.unreadNotifications = Math.max(0, (state.unreadNotifications || 0) - ids.length);
      subtractReadNotifications(ids);
      state.notifications.forEach((n) => {
        if (ids.includes(n._id)) n.read = true;
      });
      renderNotifications();
    } catch (error) {
      $("notification-status").textContent = error.message;
    }
}
$('notifications-title').insertAdjacentHTML('afterend', '<button type="button" id="notifications-read-all">Mark all as read</button>');
$('notifications-read-all').onclick = async () => {
  const button = $('notifications-read-all'), token = state.token; button.disabled = true;
  try { await send('/notifications/read-all'); if (token !== state.token) return; await refreshNotifications(); $('notification-status').textContent = 'All notifications marked as read. Pending invitations still need a response.'; }
  catch (error) { $('notification-status').textContent = error.message; }
  finally { button.disabled = false; }
};
$("notifications-toggle").onclick = openNotifications;
$("notifications").addEventListener("close", () =>
  $("notifications-toggle").setAttribute("aria-expanded", "false"),
);
$("notification-list").onclick = async (event) => {
  const button = event.target.closest("[data-response]");
  if (!button) return;
  const buttons = [...button.parentElement.querySelectorAll("button")];
  buttons.forEach((b) => (b.disabled = true));
  try {
    await send(`/notifications/${button.dataset.id}/respond`, {
      action: button.dataset.response,
    });
    await refreshNotifications();
    if (["/teams", "/my-teams"].includes(location.pathname)) await loadTeams();
    void readiness.refreshProfile();
    toast(
      button.dataset.response === "accept"
        ? "Invitation accepted."
        : "Invitation declined.",
    );
  } catch (error) {
    $("notification-status").textContent = error.message;
    buttons.forEach((b) => (b.disabled = false));
  }
};
function renderTeams() {
  if ($("teams-view").hidden) return;
  $("teams").innerHTML = state.teams.length
    ? state.teams
        .map((t) => {
          const saved = state.savedTeams.some((s) => s._id === t._id);
          return (
            '<article class="card team-card"><p class="eyebrow">' +
            escape(t.event) +
            "</p><h3>" +
            ([t.ownerId, t.creatorId, ...(t.members || []).map(m => m.userId)].map(String).includes(state.user?.id)
              ? `<button class="team-workspace-title" data-open-workspace="${escape(t._id)}">${escape(t.name)}</button>`
              : escape(t.name)) +
            "</h3>" + squadRing(t.squadBalance, t._id) + teamControls(t, state) + "<p>" +
            escape(t.description) +
            "</p>" +
            tags(t.domains || []) +
            (t.skillsNeeded.length
              ? "<p>Looking for</p>" + tags(t.skillsNeeded)
              : "") +
            "<p>" +
            t.openSlots +
            (t.openSlots === 1 ? " open slot · " : " open slots · ") +
            escape(t.status) +
            "</p>" +
            (t.eventDate ? '<p>Event date: <time datetime="' + escape(t.eventDate) + '">' + escape(t.eventDate) + "</time></p>" : "") +
            '<div class="card-footer"><div class="card-links">' +
            (t.owner
              ? '<a href="/profile/' +
                t.owner.profileId +
                '" data-route>' +
                escape(t.owner.fullName) +
                " ↗</a>"
              : "") +
            link(t.eventUrl, "Event") +
            "</div>" +
            (t.ownerId === state.user?.id
              ? '<div class="toolbar"><button data-edit-team="' +
                t._id +
                '">Edit / Invite Connections</button><button class="danger" data-delete-team="' +
                t._id +
                '">Delete</button></div>'
              : t.status === "open"
                ? inviteButton(t.ownerId, state)
                : "<p>Recruitment closed</p>") +
            '<button class="save-team" data-save-team="' +
            t._id +
            '" aria-pressed="' +
            saved +
            '">' +
            (saved ? "Saved ✓" : "Save team") +
            "</button></div></article>"
          );
        })
        .join("")
    : '<div class="empty"><h3>' +
      (location.pathname === "/saved-teams"
        ? "No saved teams yet."
        : "No teams found.") +
      '</h3><p>Explore active listings or post your own team need.</p><a href="/teams" data-route>Explore teams →</a></div>';
}
let listingPage = 1;
$('teams').insertAdjacentHTML('afterend', '<button id="teams-more" hidden>Load more teams</button>');
$('teams-more').onclick = () => loadTeams(true);
async function loadTeams(append = false) {
  append = append === true;
  const nextPage = append ? listingPage + 1 : 1;
  const version = ++teamVersion,
    saved = location.pathname === "/saved-teams",
    myTeams = location.pathname === "/my-teams";
  if ((saved || myTeams) && !state.user) {
    $("teams-status").textContent = "Sign in to see your teams.";
    $("teams").innerHTML =
      '<div class="empty"><button data-auth-open>Sign In</button></div>';
    return;
  }
  $("teams-status").textContent = "Loading teams…";
  try {
    const mine = myTeams || (state.user && $("team-view-filter").value === "mine");
    let [teams, teamRequests] = await Promise.all([api(
      saved
        ? "/teams/saved"
        : mine
          ? "/teams/mine"
          : "/teams?search=" +
            encodeURIComponent($("team-search").value.trim()) + `&page=${nextPage}`,
    ), state.user ? api("/team-requests") : Promise.resolve([])]);
    if ((mine || saved) && $("team-search").value.trim()) {
      const q = $("team-search").value.trim().toLowerCase();
      teams = teams.filter((t) =>
        [t.name, t.event, ...t.skillsNeeded, ...t.domains]
          .join(" ")
          .toLowerCase()
          .includes(q),
      );
    }
    if (version !== teamVersion) return;
    state.teamRequests = teamRequests;
    state.teams = append ? [...state.teams, ...teams] : teams;
    listingPage = nextPage; $("teams-more").hidden = mine || saved || teams.length < 30;
    if (saved) state.savedTeams = teams;
    renderTeams();
    $("teams-status").textContent = state.teams.length + (state.teams.length === 1 ? " team listing" : " team listings");
  } catch (error) {
    if (version !== teamVersion) return;
    $("teams-status").textContent = error.message;
    $("teams").innerHTML =
      '<div class="empty">Teams are unavailable. <button id="retry-teams">Try again</button></div>';
    $("retry-teams").onclick = loadTeams;
  }
}
function openTeam(team = null) {
  if (!state.user) return openAuth(() => openTeam(team));
  if (!state.profile) {
    toast("Publish your profile before creating a team.");
    return openProfile();
  }
  editingTeam = team;
  $("team-form").reset();
  void social.prepareTeam(team);
  if (team)
    for (const [key, value] of Object.entries(team)) {
      const field = $("team-form").elements.namedItem(key);
      if (field) field.value = Array.isArray(value) ? value.join(", ") : value;
    }
  $("team-error").textContent = "";
  $("team-dialog").showModal();
}
$("create-team").onclick = () => openTeam();
let teamTimer;
$("team-search").oninput = () => {
  clearTimeout(teamTimer);
  teamTimer = setTimeout(loadTeams, 300);
};
$("team-view-filter").onchange = debounce(() => loadTeams());
$("teams").addEventListener("click", (event) => {
  const edit = event.target.closest("[data-edit-team]"),
    del = event.target.closest("[data-delete-team]");
  if (edit) openTeam(state.teams.find((t) => t._id === edit.dataset.editTeam));
  if (del)
    askDelete(
      `Delete ${state.teams.find(t => t._id === del.dataset.deleteTeam)?.name || "this team"}?`,
      "This deletes the team, its discussion, assets, milestones and team notifications. Existing connections remain.",
      async () => {
        await api(`/teams/${del.dataset.deleteTeam}`, { method: "DELETE" });
        await loadTeams();
        toast("Team deleted.");
      },
    );
});
$("team-form").onsubmit = async (event) => {
  event.preventDefault();
  const values = Object.fromEntries(new FormData(event.target));
  values.openSlots = Number(values.openSlots);
  values.domains = csv(values.domains);
  values.skillsNeeded = csv(values.skillsNeeded);
  values.techStack = csv(values.techStack);
  $("save-team").disabled = true;
  $("team-error").textContent = "";
  try {
    const savedTeam = await send(
      editingTeam ? `/teams/${editingTeam._id}` : "/teams",
      values,
      editingTeam ? "PUT" : "POST",
    );
    const failedInvites = await social.inviteQueued(savedTeam);
    $("team-dialog").close();
    await loadTeams();
    if (!failedInvites) toast("Team saved. Selected invitations sent.");
  } catch (error) {
    $("team-error").textContent = error.message;
  } finally {
    $("save-team").disabled = false;
  }
};
document
  .querySelectorAll("[data-close]")
  .forEach(
    (button) => (button.onclick = () => $(button.dataset.close).close()),
  );
for (const dialog of document.querySelectorAll("dialog"))
  dialog.addEventListener("click", (event) => {
    if (event.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (
      event.clientX < r.left ||
      event.clientX > r.right ||
      event.clientY < r.top ||
      event.clientY > r.bottom
    )
      dialog.close();
  });
window.addEventListener("storage", (event) => {
  if (event.key === "reconnect_theme") applyTheme(event.newValue || "light");
  if (event.key === TOKEN_KEY) {
    clearSession(false);
    state.token = event.newValue;
    const cached = readSession(storage, state.token);
    state.user = cached?.user || null;
    state.profile = cached?.profile || null;
    renderAccount();
    if (state.token)
      hydrate().catch((error) => {
        toast(error.message);
      });
  }
});
document.addEventListener('click', event => {
  const button = event.target.closest('[data-content-page]'); if (!button || button.disabled) return;
  state.contentPageNumber = Math.max(1, (state.contentPageNumber || 1) + Number(button.dataset.contentPage)); void loadContent();
});
const social = installSocialUI({ state, api, send, openAuth, toast, refreshNotifications, loadTeams, onActivity: () => adaptivePoller?.wake() });
const readiness = installReadiness({ state, api, send, openAuth, toast, renderTeams, openNotifications, social });
if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
  initDotMatrixCanvas();
renderAccount();
void social.restore();
renderRoute();
setupGoogle();
if (state.token)
  hydrate().catch((error) => {
    toast(error.message);
  });
adaptivePoller = createPoller({
  enabled: () => Boolean(state.user),
  active: () => social.activePoll(),
  background: async () => { await refreshNotifications(); await social.refreshWorkspace(); },
});
async function refreshPublic() {
  const id = state.viewProfile?._id;
  if (!id) return;
  const version = routeVersion;
  try {
    const profile = await api(`/profiles/${id}`);
    if (version !== routeVersion) return;
    state.viewProfile = profile;
    renderViewedProfile();
  } catch (error) {
    if (version === routeVersion && error.status === 404) renderRoute();
  }
}

$("mobile-menu-toggle").onclick = () => {
  const open = $("primary-links").classList.toggle("mobile-open");
  $("mobile-menu-toggle").setAttribute("aria-expanded", String(open));
};
document.addEventListener("keydown", (e) => {
  if (
    (e.ctrlKey || e.metaKey) &&
    e.key.toLowerCase() === "k" &&
    !document.querySelector("dialog[open]")
  ) {
    e.preventDefault();
    awaitHeroSearch();
  }
  if (e.key === "Escape") {

    $("primary-links").classList.remove("mobile-open");
    $("mobile-menu-toggle").setAttribute("aria-expanded", "false");
    $("account-menu").open = false;
  }
});
document.addEventListener("click", async (e) => {
  if (e.target.closest("[data-auth-open]")) return openAuth();
  if (e.target.closest("[data-refresh-content]")) return loadContent();
  if (e.target.closest("[data-create-team]")) {
    navigate("/teams");
    return openTeam();
  }
  const college = e.target.closest("[data-college]");
  if (college) {
    $("filter-college").value = college.dataset.college;
    navigate("/#discovery");
    return loadProfiles();
  }
  const save = e.target.closest("[data-save-team]");
  if (save) {
    if (!state.user) return openAuth();
    save.disabled = true;
    const id = save.dataset.saveTeam,
      saved = state.savedTeams.some((t) => t._id === id);
    try {
      await send("/teams/" + id + "/save", {}, saved ? "DELETE" : "POST");
      state.savedTeams = await api("/teams/saved");
      if (location.pathname === "/saved-teams") await loadTeams();
      else renderTeams();
      toast(saved ? "Team removed from saved." : "Team saved.");
    } catch (error) {
      toast(error.message);
      save.disabled = false;
    }
  }

  if (!e.target.closest("#account-menu")) $("account-menu").open = false;
});
refreshHealth();


$("photo-picker").onclick = () => $("photo-file").click();
$("photo-file").onchange = async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  $("publish").disabled = true;
  $("photo-picker").disabled = true;
  $("photo-status").textContent = "Preparing photo…";
  try {
    const value = await compressPhoto(file);
    $("profile-form").elements.avatar.value = value;
    $("photo-preview").innerHTML = avatar({ avatar: value });
    $("photo-status").textContent = "Photo ready. Publish your profile to save.";
  } catch (error) { $("photo-status").textContent = error.message; }
  finally {
    event.target.value = "";
    $("publish").disabled = false;
    $("photo-picker").disabled = false;
  }
};

function openCommunity() {
  if (!state.user) return openAuth(openCommunity);
  $("community-error").textContent = "";
  $("community-dialog").showModal();
}
async function joinCommunity(code, button) {
  if (!state.user) return openAuth(() => joinCommunity(code, button));
  if (button) button.disabled = true;
  try {
    const community = await send(`/communities/${encodeURIComponent(code)}/join`);
    $("community-invite").close();
    $("notifications").close();
    toast(`You joined ${community.name}.`);
    navigate("/projects");
    await refreshNotifications();
  } catch (error) { toast(error.message); if (button) button.disabled = false; }
}
$("community-form").onsubmit = async event => {
  event.preventDefault();
  const values = Object.fromEntries(new FormData(event.target));
  values.tags = csv(values.tags);
  $("community-submit").disabled = true;
  try {
    const community = await send("/communities", values);
    $("community-dialog").close();
    event.target.reset();
    $("community-share").innerHTML = `<p>${escape(community.name)} is ready for collaborators.</p>${shareTools(community)}`;
    $("community-created").showModal();
    if (location.pathname === "/projects") await loadContent();
  } catch (error) { $("community-error").textContent = error.message; }
  finally { $("community-submit").disabled = false; }
};
document.addEventListener("click", async event => {
  if (event.target.closest("[data-create-community]")) return openCommunity();
  const join = event.target.closest("[data-join-community]");
  if (join) return joinCommunity(join.dataset.joinCommunity, join);
  const copy = event.target.closest("[data-copy-community]");
  if (copy) {
    try {
      await navigator.clipboard.writeText(inviteUrl(copy.dataset.copyCommunity));
      copy.textContent = "Copied!";
      setTimeout(() => { copy.textContent = "Copy Invite Link"; }, 2000);
    } catch { toast("Copying is unavailable. Use Share on WhatsApp."); }
  }
});
const communityInviteCode = new URLSearchParams(location.search).get("joinCommunity") || location.pathname.match(/^\/community\/join\/([^/]+)$/)?.[1];
if (communityInviteCode) {
  $("community-invite-join").onclick = () => joinCommunity(communityInviteCode, $("community-invite-join"));
  $("community-invite").showModal();
}

// Removal reasons stay on the server-side connection record.
document.body.insertAdjacentHTML('beforeend', `<dialog id="remove-connection" aria-labelledby="remove-connection-title" aria-describedby="remove-connection-prompt"><h2 id="remove-connection-title">Remove Connection</h2><p id="remove-connection-prompt"></p><form id="remove-connection-form"><label>Reason<select name="reason" required><option value="">Choose a reason</option>${['No longer collaborating', 'Not a good fit', 'Unwanted contact', 'Other'].map(r => `<option>${r}</option>`).join('')}</select></label><label>Optional note<textarea name="note" maxlength="1000"></textarea></label><p id="remove-connection-error" role="alert"></p><button type="button" id="cancel-remove-connection">Cancel</button><button type="submit">Confirm</button></form></dialog>`);
let removingConnection = null;
$('cancel-remove-connection').onclick = () => $('remove-connection').close();
document.addEventListener('click', event => {
  const button = event.target.closest('[data-remove-connection]'); if (!button || !state.user) return;
  const person = connectionPeople.find(p => p.id === button.dataset.removeConnection); if (!person) return;
  removingConnection = person.id;
  $('remove-connection-prompt').textContent = `Are you sure you want to remove ${person.name} from your connections?`;
  $('remove-connection-form').reset(); $('remove-connection-error').textContent = ''; $('remove-connection').showModal(); $('cancel-remove-connection').focus();
});
$('remove-connection-form').onsubmit = async event => {
  event.preventDefault(); const token = state.token, other = removingConnection;
  const button = event.target.querySelector('[type="submit"]'); button.disabled = true;
  try {
    await send(`/connections/${other}`, Object.fromEntries(new FormData(event.target)), 'DELETE');
    if (token !== state.token) return;
    ++connectionRevision;
    for (const invitation of state.invitations) if (invitation.senderId === other || invitation.receiverId === other) invitation.status = 'removed';
    connectionPeople = connectionPeople.filter(p => p.id !== other); renderConnections();
    renderProfiles(); renderViewedProfile();
    social.forgetConnection(other); $('remove-connection').close();
    await refreshNotifications(); toast('Connection removed.');
  } catch (error) { $('remove-connection-error').textContent = error.message; }
  finally { button.disabled = false; }
};

// Project submissions append to the authenticated builder's profile atomically.
document.body.insertAdjacentHTML('beforeend', `<dialog id="project-publish-dialog" class="editor-dialog" aria-labelledby="project-publish-title"><h2 id="project-publish-title">Publish Project</h2><form id="project-publish-form">${projectRow().replace('<button type="button" data-remove-row>Remove project</button>', '')}<p id="project-publish-error" role="alert"></p><div class="dialog-footer"><button type="button" id="project-publish-cancel">Cancel</button><button type="submit" class="primary">Publish Project</button></div></form></dialog>`);
for (const id of ['profile-form', 'project-publish-form']) {
  const form = $(id), body = document.createElement('div');
  body.className = 'editor-body';
  while (form.firstElementChild && !form.firstElementChild.classList.contains('dialog-footer')) body.append(form.firstElementChild);
  form.prepend(body);
}
function openProjectPublisher() {
  if (!state.user) return openAuth(openProjectPublisher);
  $('project-publish-form').reset(); $('project-publish-error').textContent = ''; $('project-publish-dialog').showModal();
}
$('project-publish-cancel').onclick = () => $('project-publish-dialog').close();
document.addEventListener('click', event => { if (event.target.closest('[data-publish-project]')) openProjectPublisher(); });
document.addEventListener('error', event => { if (event.target.matches?.('[data-project-thumbnail]')) event.target.remove(); }, true);
document.addEventListener('change', async event => {
  if (!event.target.matches('[data-project-upload]') || !event.target.files[0]) return;
  const token = state.token, input = event.target, row = input.closest('.project-row'); input.disabled = true;
  const form = input.closest('form'), submit = form.querySelector('[type="submit"]') || form.querySelector('#publish');
  form.dataset.thumbnailUploads = Number(form.dataset.thumbnailUploads || 0) + 1;
  if (submit) submit.disabled = true;
  try { const thumbnail = await compressPhoto(input.files[0], 480, 12000); if (row.isConnected && token === state.token) row.querySelector('[data-field="thumbnail"]').value = thumbnail; }
  catch (error) { toast(error.message); }
  finally { input.disabled = false; input.value = ''; form.dataset.thumbnailUploads = Math.max(0, Number(form.dataset.thumbnailUploads) - 1); if (submit) submit.disabled = Number(form.dataset.thumbnailUploads) > 0; }
});
$('project-publish-form').onsubmit = async event => {
  event.preventDefault(); const token = state.token, button = event.target.querySelector('[type="submit"]'); button.disabled = true;
  const project = Object.fromEntries([...event.target.querySelectorAll('[data-field]')].map(input => [input.dataset.field, input.value]));
  project.techStack = csv(project.techStack);
  try {
    const profile = await send('/projects', project);
    if (token !== state.token) return;
    state.profile = profile; editorOwner = null; renderAccount(); renderViewedProfile();
    $('project-publish-dialog').close(); toast('Project published.'); navigate('/showcase');
  } catch (error) { $('project-publish-error').textContent = error.status === 409 ? 'You can publish up to 20 projects. Manage them in Edit Profile.' : error.message; }
  finally { button.disabled = false; }
};

document.addEventListener('click', async event => {
  const button = event.target.closest('[data-verify-proof]'); if (!button || !state.user || !state.profile) return;
  const token = state.token; button.disabled = true; button.textContent = 'Checking public work…';
  try {
    const proof = await send('/verification/proof-of-work');
    if (token !== state.token) return;
    state.profile.proofVerification = proof;
    if (state.viewProfile?.userId === state.user.id) state.viewProfile.proofVerification = proof;
    renderAccount(); renderViewedProfile(); await readiness.refreshProfile(); await loadProfiles();
    toast(proof.verified ? 'Public evidence checked. Role assessment saved.' : proof.summary);
  } catch (error) { toast(error.message + (error.retryAfter ? ` Retry in ${error.retryAfter} seconds.` : '')); }
  finally { button.disabled = false; button.textContent = 'Verify public work'; }
});

$('saved-builders').onclick = () => {
  const y = scrollY;
  state.savedBuildersOnly = !state.savedBuildersOnly;
  $('saved-builders').setAttribute('aria-pressed', String(state.savedBuildersOnly));
  $('profiles-more').hidden = state.savedBuildersOnly || state.profiles.length < 30;
  renderProfiles(); window.scrollTo(0, y);
};
document.addEventListener('click', async event => {
  const savedFilter = event.target.closest('[data-saved-projects]');
  if (savedFilter) { const y = scrollY; state.savedProjectsOnly = !state.savedProjectsOnly; state.contentPageNumber = 1; await loadContent(); window.scrollTo(0, y); return; }
  const button = event.target.closest('[data-bookmark]');
  if (!button) return;
  const kind = button.dataset.bookmark, id = button.dataset.bookmarkId;
  const source = kind === 'builders' ? [...state.profiles, ...(state.squadCandidates || [])] : state.showcaseItems || [];
  const item = [...source, ...shortlist.list(state.user?.id, kind)].find(p => String(kind === 'builders' ? p._id : p.id) === id);
  if (!item) return;
  const y = scrollY;
  try {
    const saved = shortlist.toggle(state.user?.id, kind, item);
    button.setAttribute('aria-pressed', String(saved));
    button.setAttribute('aria-label', saved ? 'Remove from shortlist' : 'Bookmark');
    button.querySelector('svg').setAttribute('fill', saved ? 'currentColor' : 'none');
    button.lastChild.textContent = saved ? ' Saved' : ' Bookmark';
    if (kind === 'builders' && state.savedBuildersOnly) renderProfiles();
    if (kind === 'projects' && state.savedProjectsOnly) await loadContent();
    window.scrollTo(0, y);
  } catch { toast('Could not save this shortlist. Check browser storage permissions or remove an older item.'); }
});
document.addEventListener('click', async event => {
  const button = event.target.closest('[data-fix-squad]'); if (!button) return;
  if (!state.user) { event.preventDefault(); return openAuth(() => button.isConnected && button.click()); }
  const panel = button.nextElementSibling, token = state.token;
  if (panel.dataset.loading) return;
  panel.dataset.loading = 'true'; panel.textContent = 'Finding builders who fill missing roles…';
  try {
    const result = await api(`/teams/${encodeURIComponent(button.dataset.fixSquad)}/recommendations`);
    if (!panel.isConnected || token !== state.token) return;
    state.squadCandidates = result.recommendations.map(r => r.profile);
    panel.innerHTML = `<p class="muted">${escape(result.note)}</p>` + (result.recommendations.map(r => `<section><h4>${r.currentScore} → ${r.projectedScore} (+${r.boost})</h4><p>Fills: ${escape(r.fills.join(', '))}</p>${profileCard(r.profile, state)}</section>`).join('') || '<p>No available builder in the current candidate sample improves missing-role coverage. Try updating skills or checking back later.</p>');
  } catch (error) { panel.textContent = error.message; }
  finally { delete panel.dataset.loading; }
});
