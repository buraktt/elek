# Android

[Back to the docs map](../index.md).

Kotlin + Jetpack Compose (Material3) app in `android/`; Gradle root is `android/`,
module `:app`. It is a native re-implementation of the iOS app: every iOS screen has
an Android counterpart. There is no Kotlin Multiplatform shared module, so a feature
change in one client must be mirrored in the other by hand.

Start in `app/src/main/java/app/elek/elek/`:

- `app/`: root composable `ElekApp` (routing by login state and the server-provided
  `user.state`, like iOS `ContentView`), `HomeScreen` (tabs + vote button), NavHost.
  `HomeTab` in `data/NavigationState.kt` defines the tab order; never use an index.
- `data/`: wire models (`Models.kt`, mirror of the iOS structs), `ApiService`
  (Ktor; one token refresh + retry on 401), `TokenStorage` (encrypted prefs),
  `UserStore`, `CategoryStore`, `NavigationState`, `AppEvents`.
- `common/`: `AppContainer` (manual DI), `appViewModel { }` factory, date and
  image-url helpers.
- `navigation/AppNavigator.kt`: route patterns and typed push navigation.
- `ui/`: design system and shared components. `ui/theme/Theme.kt` holds the pastel
  `ElekColors` palette, `ui/theme/Type.kt` the sans-serif type scale,
  `ui/theme/Pastel.kt` the radii/spacing and `Modifier.elekCanvas()`,
  `ui/components/Pastel.kt` the shared `ElekScreenHeader`, `SectionLabel`,
  `PastelCard`, `PastelPill` and `ElekTopBar`. The design is flat: no gradients and
  no shadows, only solid fills, hairlines and whitespace. Screens take colors and
  type only from the tokens; see [`../design.md`](../design.md). The palette is
  light-only (`ElekTheme` ignores the system dark setting, `forceDarkAllowed=false`,
  light system bars in `MainActivity`), and the canvas is painted once by
  `ElekApp`, so screens keep their scaffolds transparent.
- Feature packages, one per iOS folder: `auth/`, `onboarding/`, `people/`,
  `splash/`, `feed/`, `question/`, `comments/`, `chat/`, `profile/`.
- `notifications/`: FCM service and `NotificationManager`.

Contracts and traps:

- UI copy is Turkish and mirrors `ios/elek/Common/LocalizedStrings.swift`; strings
  live in `res/values/strings_<area>.xml` with an area prefix.
- iOS-only: Sign in with Apple and the notification service extension have no
  Android counterpart. Google login works on both; there is no email login.
- Two product flavors, `staging` (`app.elek.elek.staging`, label "elek staging",
  `https://api-staging.elek.app`) and `production` (`app.elek.elek`,
  `https://api.elek.app`), so both install side by side and are separate Play
  Console apps. Variants are `<flavor><BuildType>`, for example
  `stagingDebug`; there is no plain `debug` variant.
- API base URL: `BuildConfig.API_URL`. Release builds always use the flavor's URL.
  Debug builds use `ANDROID_API_URL` (environment, then the root `.env`, then
  `http://10.0.2.2:9980`). Google sign-in needs the web OAuth client the API
  verifies: `ANDROID_GOOGLE_WEB_CLIENT_ID_STAGING` / `_PRODUCTION`, falling back
  to `ANDROID_GOOGLE_WEB_CLIENT_ID`; without it the Google button shows an error.
- Push needs one Firebase app per flavor: `android/app/src/staging/google-services.json`
  and `android/app/src/production/google-services.json` (gitignored; the package
  names inside must match the application ids). The google-services plugin is
  always applied with `missingGoogleServicesStrategy = WARN`: a variant without
  its file builds with a warning and push is off.
- Compose BOM is 2023.08 (Compose 1.5): no `Icons.AutoMirrored`, `@OptIn` for
  experimental Material3 APIs.
- The debug build allows cleartext HTTP (`src/debug/AndroidManifest.xml`) for the
  emulator URL; release builds do not.
- `allowBackup` is off: tokens are encrypted with a device-bound key and cannot be
  restored on another device.
- Release signing: `signingConfigs.release` exists only when `ANDROID_KEYSTORE_FILE` is
  set (with `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`);
  otherwise release builds stay unsigned. CI: `.github/workflows/android-staging.yml`
  and `android-main.yml`, see [`../releases.md`](../releases.md).
- Versions: `versionCode`/`versionName` in `android/app/build.gradle.kts` (shared by
  both flavors); dependency versions in `android/gradle/libs.versions.toml`.

Commands: `mise run android-build`, `android-test`, `android-lint`,
`android-fmt`, `android-release`, `android-itest`. `android-release` builds both
AABs; `mise run android-release -- staging` (or `production`) builds one. The
scripts use `ANDROID_HOME` (default `~/Android/Sdk`) and JDK 17 from `mise.toml`.

Rules for agents are in `android/AGENTS.md`. Testing:
[`../testing.md`](../testing.md). Release: [`../releases.md`](../releases.md).
