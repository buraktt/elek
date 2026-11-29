# Android

[Back to the docs map](../index.md).

Kotlin + Jetpack Compose app in `android/`; Gradle root is `android/`, module
`:app`.

- `app/src/main/java/app/elek/elek/`: screens and ViewModels by feature
  (`home/`, `question/`, `bottom_nav/`, `answer/`, `auth/`, `user/`).
- Networking: `api/ApiService.kt` (Ktor).
- Dependency container and ViewModel factory: `common/`.
- API base URL: `BuildConfig.API_URL`, set in `android/app/build.gradle.kts`
  from `ANDROID_API_URL` (process environment, then the root `.env`, then
  `http://10.0.2.2:8080`).
- Versions: `versionCode`/`versionName` in `android/app/build.gradle.kts`;
  dependency versions in `android/gradle/libs.versions.toml`.

Commands: `mise run android-build`, `android-test`, `android-lint`,
`android-fmt`, `android-release`, `android-itest`. The scripts use
`ANDROID_HOME` (default `~/Android/Sdk`) and JDK 17 from `mise.toml`.

Rules for agents are in `android/AGENTS.md`. Testing:
[`../testing.md`](../testing.md). Release: [`../releases.md`](../releases.md).
