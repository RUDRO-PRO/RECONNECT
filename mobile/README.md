# Reconnect native Android

Standalone Expo SDK 55 / React Native Android app. Production API:
`https://reconnect-network.vercel.app/api`.

The app uses Expo Router with native stack screens and a custom five-tab bar.
No WebView or hosted website is used for application screens. The web design
audit and route inventory are recorded in `DESIGN_AUDIT.md`.

## Implemented flows

- Native Google sign-in, email login, registration with email OTP/resend, password recovery/reset; JWT session
  stored in Expo SecureStore, restored on launch, cleared on logout or API 401.
- Discover/search/filter builders, match suggestions, connections, team invites.
- Public team search, saved/my teams, create/edit/delete listings, public rosters,
  membership requests, connection invites, and the team workspace.
- Community/project discovery, create/join/share communities, image chat, and
  member administration.
- Native resource/legal pages, college hubs, mentors, calendar, and service status.
- Team and direct chat with cursor pagination, optimistic sends, retry, and polling
  suspended when backgrounded, unfocused, or offline.
- Project state, progress percentage, sprint goal, milestone creation/completion.
- Shared asset gallery, preview, upload/delete, camera and native photo picker.
- Notifications, connection/team responses, older updates, batched mark-as-read.
- Own/public profiles and full editing: avatar, education, skills/proficiency,
  projects, links/resume, proof of work, interests, availability, and mentorship.
- Persistent manual light/dark theme, bundled Inter 400–900, original handshake
  logo, and a 20-second/30fps hero rendered from the web canvas source.

Images are resized/recompressed as JPEG until the entire encoded data URL is
strictly below 120,000 characters, satisfying the backend limit and remaining
below 120 KB decoded. Direct messages support text, matching their API; shared
images are available in team/community chat and the team asset gallery.

## Validation and builds

```powershell
npm ci
npm run lint
npm run typecheck
npm test
npx expo export --platform android
npm run build:release
node scripts/verify-android.cjs
```

This is a JavaScript project; the TypeScript configuration uses `allowJs` with
`checkJs: false`. ESLint and the production Hermes export validate application
source; this is not a claim of full static type coverage.

`android/` is already generated. The release signing config reads secrets from
environment variables. `scripts/build-android.cjs` loads the existing JSON
`KEYSTORE_CREDENTIALS.txt` from `%USERPROFILE%\Desktop\RECONNECT-ANDROID` and the
installed SDK/JDK paths from `%USERPROFILE%\.bubblewrap\config.json`. Credentials
are passed only through process environment, never written into Gradle files.

`RECONNECT_RELEASE_DIR` can override the credentials/output directory;
`RECONNECT_BUILD_ROOT` can override the native build location. The build runs
`gradlew.bat assembleRelease` and copies the result to
`Reconnect-native-release.apk`. Verification checks the signature against the
keystore, application ID, non-debuggable manifest, embedded JS bundle, and Hermes
libraries for ARM64 and ARMv7; it writes `native-release-verification.json` beside
the APK.

On Windows, long repository paths can exceed Ninja's 260-character filename
limit. For this workspace, compile an identical copy from a short directory such
as `C:\rn-reconnect-20261108` and set `RECONNECT_BUILD_ROOT` to it before running
the build script. Copy source and dependencies, excluding `.gradle`, `.cxx`,
`android/build`, and `android/app/build` so native intermediates are regenerated.
Do not move or delete the original repository to work around this limitation.

The Android SDK must also have a space-free path: CMake's Windows short filename
conversion can otherwise turn `clang++` into a name that links as a C compiler.
This machine's SDK copy is `C:\reconnect-sdk`. A short Java temporary directory
also avoids Windows local socket path errors. Use these process-local settings:

```powershell
$env:RECONNECT_BUILD_ROOT = 'C:\rn-reconnect-20261108'
$env:RECONNECT_ANDROID_SDK_ROOT = 'C:\reconnect-sdk'
$env:TEMP = 'C:\rn-reconnect-20261108\tmp'
$env:TMP = $env:TEMP
$env:JAVA_TOOL_OPTIONS = '-Djava.io.tmpdir=C:\rn-reconnect-20261108\tmp'
npm run build:release
npm run verify:release
```

Ensure the short-path source copy matches `mobile/` before each build. These
environment settings do not change the machine's global SDK or Java settings.

The signing config plugin is idempotent and regression-tested. Explicitly pinning
`expo-font` to SDK 55 avoids a newer incompatible peer dependency from the icons
package.

Production public endpoint and authentication-boundary smoke checks passed.
Authenticated workflows require a verified user account; end-to-end device and
email OTP testing have not been performed in this build session.

## Native UI verification scope

`src/theme/tokens.js` holds the web CSS colors, typography, radii, spacing, and
motion timings. CSS pixels map to native density-independent points. The manual
light default/dark toggle is stored in SecureStore; the native status/system bars
follow the chosen theme. Reduced motion disables the decorative hero, press,
tab/progress, and screen-transition animations. Mobile dialogs use square edges,
matching the web mobile breakpoint, and chat uses Android `adjustResize`.

The native adaptation uses a bottom bar in place of the web navbar and a theme
crossfade in place of the browser-only circular View Transition. Hover becomes
press feedback. No browser rendering is included. Artwork is bundled as animated
WebP generated from the existing source by `scripts/render-hero.cjs`; that optional
build-time script uses `@napi-rs/canvas` under `.build-cache/artwork` and is not part
of the APK runtime. Inter is licensed under the bundled SIL OFL.

Google sign-in requires `com.rudro.reconnect` plus the release SHA-1 in the same
Google Cloud project as the public `/api/config` web client ID. The code exchanges
the native ID token at `/api/auth/google`; no OAuth secret is bundled. This cloud
registration and an actual Google login cannot be verified without a device.
No Android device/emulator was attached during this overhaul, so visual parity,
keyboard behavior, camera/gallery, and authenticated OTP/Google flows still need
a device acceptance pass. Compilation is not a substitute for that check.
