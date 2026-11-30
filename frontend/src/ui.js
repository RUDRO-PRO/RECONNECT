import { shortlist } from "./shortlist.js";
export const $ = (id) => document.getElementById(id);
export const escape = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export const safeUrl = (value) => {
  try {
    const u = new URL(value);
    return ["https:", "http:"].includes(u.protocol) &&
      !u.username &&
      !u.password
      ? escape(u.href)
      : "";
  } catch {
    return "";
  }
};
export const tags = (values) =>
  `<div class="tags">${values.map((s) => `<span class="tag">${escape(typeof s === "string" ? s : s.name)}</span>`).join("")}</div>`;
export const link = (url, label) =>
  safeUrl(url)
    ? `<a href="${safeUrl(url)}" target="_blank" rel="noopener noreferrer">${escape(label)} ↗</a>`
    : "";
export const avatarUrl = (value) => /^\/api\/avatars\/[a-f\d]{24}\?v=[a-f\d]{12}$/i.test(value || "") ? value : typeof value === "string" && value.length <= 700000 && /^data:image\/(?:jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value) ? value : safeUrl(value);
export const avatar = (p) =>
  avatarUrl(p.avatar)
    ? `<img class="profile-avatar" src="${avatarUrl(p.avatar)}" alt="" referrerpolicy="no-referrer" loading="lazy">`
    : `<span class="initial">${escape((p.fullName || p.name || "?").charAt(0).toUpperCase())}</span>`;
export function inviteButton(userId, state) {
  const own = userId === state.user?.id;
  const i = state.invitations.find(
    (i) => i.senderId === userId || i.receiverId === userId,
  );
  if (i?.status === "accepted" && !own) return `<button class="primary" data-message="${escape(userId)}">Message</button>`;
  const incoming = i?.status === "pending" && i.receiverId === state.user?.id;
  const label = own
    ? "Your profile"
    : i?.status === "accepted"
      ? "Connected ✓"
      : i?.status === "removed" ? "Connection removed" : i?.status === "rejected"
        ? "Invitation declined"
        : i
          ? incoming
            ? "Respond in notifications"
            : "Invited ✓"
          : "Connect & Send Note";
  return `<button class="${!own && !i ? 'connect-note' : ''}" data-invite="${escape(userId)}" ${incoming ? 'data-incoming="true"' : ""} ${own || (i && !incoming) ? "disabled" : ""}>${label}</button>`;
}
export function profileCard(p, state) {
  return `<article class="card builder-card">${bookmarkButton(p, state, "builders")}${avatar(p)}<h3><a class="profile-card-link" href="/profile/${escape(p._id)}" data-profile-modal="${escape(p._id)}">${escape(p.fullName)}</a></h3>${proofBadge(p, false, "Member")}${p.headline ? `<p class="builder-role">${escape(p.headline)}</p>` : ""}${p.college?.institution ? `<p class="builder-institution">${escape(p.college.institution)}</p>` : ""}${tags(p.skills || [])}${p.proofOfWork ? (p.proofOfWork.length > 180 ? `<details class="card-evidence"><summary>Proof of work</summary><p>${escape(p.proofOfWork)}</p></details>` : `<p>${escape(p.proofOfWork)}</p>`) : ""}${p.hackathonAvailability?.available ? '<p class="availability">● Available for Hackathons</p>' : ""}${matchExplanation(p)}<div class="card-footer"><div class="card-links"><a href="/profile/${escape(p._id)}" data-profile-modal="${escape(p._id)}">View profile</a>${link(p.githubUrl, "GitHub")}</div>${inviteButton(p.userId, state)}</div></article>`;
}
export function publicProfile(p, state) {
  const own = p.userId === state.user?.id;
  const section = (title, content, prompt) =>
    content
      ? `<section class="profile-section"><h2>${title}</h2>${content}</section>`
      : own
        ? `<section class="profile-section owner-prompt"><h2>${title}</h2><button data-edit-profile>${prompt}</button></section>`
        : "";
  const education = [
    p.college?.institution,
    p.college?.degree,
    p.college?.department,
    p.college?.batchYear,
  ].filter(Boolean);
  return `<a href="/#discovery" data-route class="back-link">← Explore builders</a><div class="profile-cover"></div><section class="profile-identity">${avatar(p)}<div><h1>${escape(p.fullName)}</h1>${proofBadge(p, true)}${p.headline ? `<p class="headline">${escape(p.headline)}</p>` : ""}${p.college?.institution ? `<p class="muted">${escape(p.college.institution)}${p.college.batchYear ? ` · Class of ${escape(p.college.batchYear)}` : ""}</p>` : ""}${p.hackathonAvailability?.available ? '<p class="availability">● Available for Hackathons</p>' : ""}</div><div class="profile-actions">${own ? '<button class="primary" data-edit-profile>Edit Profile</button><button data-verify-proof>Verify public work</button><button class="danger" data-delete-profile>Delete Profile</button>' : inviteButton(p.userId, state)}</div><div class="card-links">${link(p.githubUrl, "GitHub")}${link(p.linkedinUrl, "LinkedIn (supplied)")}${link(p.leetcodeUrl, "LeetCode")}${link(p.portfolioUrl, "Portfolio")}${link(p.resumeUrl, "Resume")}</div></section><div class="profile-layout"><div>${section("About", p.about ? `<p class="preserve-lines">${escape(p.about)}</p>` : "", "Tell your story")}${section("Projects", p.projects?.length ? p.projects.map((project) => `<article class="project-card"><h3>${escape(project.title)}</h3>${project.description ? `<p class="preserve-lines">${escape(project.description)}</p>` : ""}${projectThumbnail(project)}${tags(project.techStack || [])}<div class="card-links">${link(project.repoUrl, "GitHub Repository")}${link(project.liveUrl, "Live Demo")}${link(project.videoUrl, "Video demo")}</div></article>`).join("") : "", "Add your first project")}${section("Proof of work", p.proofOfWork ? `<p class="preserve-lines">${escape(p.proofOfWork)}</p>` : "", "Share an achievement")}</div><aside>${section("Education", education.length ? `<p>${education.map(escape).join("<br>")}</p>` : "", "Add your education")}${section("Skills", p.skills?.length ? `<p class="muted">Self-assessed proficiency</p>${p.skills.map((s) => `<div class="skill-detail"><strong>${escape(s.name)}</strong>${s.category ? `<span>${escape(s.category)}</span>` : ""}${s.proficiency ? `<span class="tag">${escape(s.proficiency)}</span>` : ""}</div>`).join("")}` : "", "Add your first skill")}${section("Interests", p.interests?.length ? tags(p.interests) : "", "Add your interests")}${section("Open to roles", p.hackathonAvailability?.roles?.length ? tags(p.hackathonAvailability.roles) : "", "Add collaboration roles")}${section("Target event domains", p.hackathonAvailability?.domains?.length ? tags(p.hackathonAvailability.domains) : "", "Choose event domains")}</aside></div>`;
}
export function skillRow(s = {}) {
  return `<div class="skill-row repeater"><label>Skill<input data-field="name" maxlength="50" required value="${escape(s.name)}"></label><label>Category<input data-field="category" maxlength="50" value="${escape(s.category)}" placeholder="e.g. Backend"></label><label>Proficiency<select data-field="proficiency">${["", "Learning", "Comfortable", "Advanced"].map((v) => `<option value="${v}" ${v === (s.proficiency || "") ? "selected" : ""}>${v || "Not specified"}</option>`).join("")}</select></label><button type="button" data-remove-row aria-label="Remove skill">×</button></div>`;
}
export function projectRow(p = {}) {
  return `<fieldset class="project-row repeater"><legend>Project</legend><label>Title<input data-field="title" required maxlength="120" value="${escape(p.title)}"></label><label>Description<textarea data-field="description" maxlength="3000" rows="3">${escape(p.description)}</textarea></label><label>Tech stack (comma separated)<input data-field="techStack" maxlength="1800" value="${escape(p.techStack?.join(", "))}"></label><div class="form-row"><label>Live URL<input data-field="liveUrl" type="url" maxlength="2048" value="${escape(p.liveUrl)}"></label><label>Repository URL<input data-field="repoUrl" type="url" maxlength="2048" value="${escape(p.repoUrl)}"></label></div><label>Video / YouTube URL<input data-field="videoUrl" type="url" maxlength="2048" value="${escape(p.videoUrl)}"></label><label>Thumbnail URL<input data-field="thumbnail" maxlength="12000" value="${escape(p.thumbnail)}" placeholder="https://..."></label><label>Or upload thumbnail<input type="file" data-project-upload accept="image/png,image/jpeg,image/webp"></label><button type="button" data-remove-row>Remove project</button></fieldset>`;
}

export function projectThumbnail(p) {
  const url = /^data:image\/(?:jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(p.thumbnail || '') ? p.thumbnail : safeUrl(p.thumbnail);
  return `<div class="project-thumbnail"><span aria-hidden="true">&lt;/&gt;</span>${url ? `<img data-project-thumbnail src="${url}" alt="${escape(p.title)} thumbnail" loading="lazy" referrerpolicy="no-referrer">` : ''}</div>`;
}
export function showcaseCard(p, state) {
  return `<article class="showcase-card">${bookmarkButton(p, state, "projects")}${projectThumbnail(p)}<p class="eyebrow">${escape(p.builder?.fullName || 'Builder')}</p><h2>${escape(p.title)}</h2><p class="project-summary">${escape((p.description || '').slice(0, 180))}</p><div class="card-footer"><div class="card-links">${link(p.repoUrl, 'GitHub')}${link(p.liveUrl, 'Live Demo')}${link(p.videoUrl, 'Video')}</div><details><summary>Project details</summary><p class="preserve-lines">${escape(p.description)}</p>${tags(p.techStack || [])}</details>${p.builder?.userId ? inviteButton(String(p.builder.userId), state) : ''}</div></article>`;
}

export function proofBadge(profile, detail = false, unverifiedLabel = "Role not verified") {
  const p = profile.proofVerification;
  if (!p) return `<p class="muted proof-status">${escape(unverifiedLabel)}</p>`;
  const repos = p.evidence?.github?.repos || [];
  const commits = repos.reduce((sum, r) => sum + (r.sampledAuthorCommits || 0), 0);
  const label = p.verified ? `✓ ${p.role} · public evidence checked` : unverifiedLabel;
  return `<div class="proof-badge"><strong>${escape(label)}</strong>${detail ? `${proofPills(p)}<p>${escape(p.summary)}</p>` : `<details class="card-evidence"><summary>Evidence summary</summary>${proofPills(p)}<p>${escape(p.summary)}</p></details>`}${detail ? `<p class="muted">AI confidence: ${Math.round((p.confidence || 0) * 100)}% (estimate). Checked ${escape(new Date(p.checkedAt).toLocaleDateString())}. ${escape(p.ownership)}</p><p>${repos.length} sampled repositories · ${commits} sampled author commits</p><p class="muted">${escape(p.evidence?.github?.scope)}</p><div class="card-links">${repos.map(r => link(r.url, r.id)).join('')}</div><p>LinkedIn: supplied link only. LeetCode: ${p.evidence?.leetcode?.status === 'live' ? (p.evidence.leetcode.solved || []).map(c => `${escape(c.difficulty)}: ${escape(c.count)}`).join(' · ') : escape(p.evidence?.leetcode?.status || 'not supplied')}</p>` : ''}</div>`;
}
export function squadRing(balance, teamId) {
  if (!balance) return '<p class="muted">Squad score unavailable</p>';
  const score = Math.max(0, Math.min(100, Number(balance.score) || 0));
  return `<div class="squad-balance"><div class="squad-ring" role="img" aria-label="Squad balance ${score} out of 100" style="--score:${score}%"><strong>${score}</strong></div><div><strong>Squad balance</strong><p>${escape(balance.suggestion)}</p><details><summary>Score breakdown</summary><p>Coverage ${escape(balance.breakdown?.coverage)}/60 · Complementarity ${escape(balance.breakdown?.complementarySkills)}/20 · Public proof ${escape(balance.breakdown?.proofSignals)}/20</p><p>${escape(balance.basis)}</p></details>${teamId ? `<details class="fix-squad"><summary data-fix-squad="${escape(teamId)}">Fix My Squad</summary><div role="status"></div></details>` : ""}</div></div>`;
}

export function bookmarkButton(item, state, kind) {
  if (!(kind === 'builders' ? item._id : item.id)) return '';
  const saved = shortlist.has(state.user?.id, kind, item);
  return `<button type="button" class="bookmark-toggle" data-bookmark="${kind}" data-bookmark-id="${escape(kind === 'builders' ? item._id : item.id)}" aria-pressed="${saved}" aria-label="${saved ? 'Remove from shortlist' : 'Bookmark'}"><svg width="16" height="18" viewBox="0 0 16 20" fill="${saved ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M2 1h12v17l-6-4-6 4Z"/></svg> ${saved ? 'Saved' : 'Bookmark'}</button>`;
}
function matchExplanation(p) {
  const b = p.matchBreakdown;
  if (!b) return p.matchReason ? `<p class="match-reason">${escape(p.matchReason)}</p>` : '';
  return `<section class="match-explanation"><h4>Why You Match</h4>${b.fallback ? '<p class="muted">Broader suggestion; exact alignment is not confirmed.</p>' : ''}<p><strong>Skill coverage:</strong> ${escape(b.yourCoverage.join(', ') || 'Unclassified')} + ${escape(b.candidateCoverage.join(', ') || 'Unclassified')}. Adds ${escape(b.complementarySkills.join(', ') || 'no distinct listed skills')}.</p><p><strong>Hackathon domains:</strong> ${escape(b.sharedDomains.join(', ') || 'No shared domains listed')}.</p><p><strong>Availability:</strong> ${escape(b.availability)}.</p><p class="muted">Skills and availability are self-reported.</p></section>`;
}
function proofPills(proof) {
  const repos = proof.evidence?.github?.repos || [], totals = {};
  for (const repo of repos) for (const [language, bytes] of Object.entries(repo.languages || {})) totals[language] = (totals[language] || 0) + Number(bytes || 0);
  const languages = Object.entries(totals).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name]) => name);
  const lc = proof.evidence?.leetcode, projects = proof.evidence?.projectLinks;
  const pills = [`${repos.length} GitHub repos sampled`, ...languages.map(l => `GitHub: ${l}`), `${repos.reduce((n, r) => n + (r.sampledAuthorCommits || 0), 0)} sampled author commits`];
  if (lc?.status === 'live') pills.push(...(lc.solved || []).map(c => `LeetCode ${c.difficulty}: ${c.count}`));
  else pills.push('LeetCode: no live counts');
  if (projects) pills.push(`${projects.demos} submitted demos`, `${projects.videos} submitted videos`);
  return `<div class="evidence-pills">${tags(pills)}<p class="muted">Public-source snapshot at verification time; linked account ownership is unconfirmed. Demo/video links and listed skills are self-reported, not verified deployments.</p>${repos.length ? `<details><summary>Sampled repositories</summary><div class="card-links">${repos.slice(0, 3).map(r => link(r.url, r.id)).join('')}</div></details>` : ''}</div>`;
}
