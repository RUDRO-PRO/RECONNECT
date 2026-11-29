# Native design audit — web source of truth

Audited `frontend/src/style.css` (including final overrides at 1674–1863),
`frontend/index.html`, `ui.js`, `content.js`, `social.js`, `communities.js`,
`readiness.js`, `teamWorkspace.js`, and `canvas.js` before UI implementation.
The app source is `mobile/` (Expo 55 / React Native 0.83). The Desktop
RECONNECT-ANDROID Gradle project is the old TWA, not the native application.

## Tokens (CSS px translated to density-independent native units)

| Web source | Exact value | Native application |
|---|---|---|
| :root / :root.dark background | #ffffff / #000000 | Screens, system bars |
| surface | #ffffff / #0a0a0a | Cards, sheets |
| soft | #fafafa / #111111 | Filters, chat bubbles |
| ink / accent | #000000 / #ffffff | Text, primary controls |
| on-accent | #ffffff / #000000 | Primary button text |
| muted / success | #525252 / #a3a3a3 | Secondary copy, availability |
| line | #e5e5e5 / #222222 | 1px borders |
| error | #525252 / #e5e5e5 | Inline errors (web deliberately monochrome) |
| tags | #fafafa / #171717; dark border #262626 | Skill badges |
| remove-member | #b91c1c / #fca5a5 | Semantic token; member removal uses a native confirmation sheet |
| operational status | #43805b | Semantic status token; native status is currently text |
| Inter | 400,500,600,700,800,900 | Bundled fonts; no system-font substitution |
| brand | 20 / 900 / -1 tracking | Native header and splash |
| hero mobile minimum | 54 / 500 / 56.16 line / -3.51 tracking | Home headline |
| section h1 / mobile h2 | 38 / 26, weight 500, -1 tracking | Page hierarchy |
| card h3 | 20 / 500 | Builder and team names |
| muted/card body | 13 / 22.1 line | Supporting content |
| eyebrow | 10 / 600 / 1.6 tracking | Section labels |
| controls | 13 / 18.2 line, primary 500 | Buttons |
| mobile inputs | 16 / 24 line; 11 padding; 8 radius | Forms and chat |
| shapes | card 16, filter 14, input 8, tag 6, chat 12, pill 999 | Shared primitives |
| spacing | card 25, grid 18, mobile page 18, sheet 16, field gap 6 | Screen layouts |
| coarse pointer minimum | 44px | Native touch targets |
| card interaction | translateY(-2), 200ms; shadow 0 4 12 #00000012 | Native button movement uses -2/200ms; desktop card hover/shadow is not applied to static phone cards |
| theme | 300ms ease-in-out; persisted explicit choice, default light | Theme context and toggle |
| active nav | 2px underline, 180ms ease | Bottom navigation active indicator |
| progress | 400ms ease | Animated progress meter |

Mobile web disables header backdrop blur and makes dialogs full-screen with
square corners. Native mobile sheets follow that rule; no invented glass effect.
Reduced-motion settings disable decorative motion. There is no web onboarding
wizard: the public landing hero is the onboarding entry point.

## Route / modal inventory

- `/`, `/#discovery`: native Home hero and builder directory, filters, connection
  introduction, AI match results, builder profile sheet.
- Auth dialog: native sign-in/join/recovery sheets, Google ID token exchanged at
  `/auth/google`, SMTP OTP/register/reset unchanged, SecureStore JWT session.
- `/teams`, `/my-teams`, saved teams: native Teams; create/edit listing,
  roster, join requests, connection invite controls; workspace Chat / Project
  State / Assets including image preview and deletion confirmation.
- `/projects`: native Community & Projects; create/join/share community,
  community room with images and members/add/remove sheet, project showcase.
- Direct-message dialog: native conversation list and full-screen thread.
- Notifications dialog: native updates and accept/decline actions.
- `/profile/:id`, profile editor: native identity, education, skills/projects,
  collaboration preferences, camera/gallery picker and previews.
- `/hubs`, `/calendar`, `/mentorship`, `/status`: native More destinations.
- `/resources/{faq,skills,api,github,linkedin,twitter,discord}` and
  `/legal/{privacy,terms,guidelines,conduct,cookies}`: native text/link content
  generated from the web content module; external destinations use the system
  browser, never a WebView screen.

Google Android OAuth requires the native package and release signing SHA-1
registered in the same Google project as the backend web client ID. The old TWA
registration alone does not establish native OAuth configuration. No client
secret belongs in the APK. Team roles are displayed as supplied by the API;
there is no backend endpoint for arbitrary role reassignment.

## Applied native translations

- The source of truth remains `frontend/src/style.css`, `ui.js`, `content.js`,
  `canvas.js`, `communities.js`, `social.js`, and `teamWorkspace.js`.
- `src/theme/tokens.js` / `ThemeProvider.js`: both palettes, Inter type scale,
  shapes, spacing, persisted theme and 300ms native crossfade.
- `src/components/ui.js`: original logo, buttons, fields, avatars, tags, loading
  skeletons, confirmation sheets and snackbars.
- `src/app/`: native Expo Router screens and custom bottom tabs; 180ms active
  indicator, native stack transitions, safe areas and themed system bars.
- `src/components/Hero.js`: original canvas math pre-rendered at 390×700, 30fps,
  20 seconds, light/dark WebP. Stops when the screen loses focus/backgrounds;
  hidden for reduced motion. This scales the portrait art on other devices.
- `src/components/Chat.js`: 12px bubbles, 12×16 padding, 14/22.4 body,
  11px timestamps, 6px image radius, native camera/gallery compression.
- `ProgressBar.js`: 12px meter, radius20, #80808025 track, 400ms fill.
- Workspace gallery: radius12, padding12, #80808040 border, 150px image height,
  radius8; single-column on narrow phones to preserve the web 220px minimum.
- Native resources use bundled structured text from `frontend/src/content.js`,
  with system-browser links only for explicitly external destinations.

No attached emulator/device was available for screenshot comparison. These are
source-derived native mappings, not a claim of measured pixel-perfect parity on
all Android screen sizes. Browser hover and View Transition APIs are translated
to native press feedback and crossfade; the web navbar becomes native tabs.
