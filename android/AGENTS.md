# Android agent rules

Kotlin/Compose app under `android/`. Read `.agents/docs/android/README.md` for
the map.

- Keep the Gradle root at `android/`; do not add a second settings file at the
  repository root.
- New dependencies go into `android/gradle/libs.versions.toml` and are referenced
  through the catalog, not with literal coordinates in `app/build.gradle.kts`.
- Each screen gets a `ViewModel` in the same feature package; create ViewModels
  through `common/ViewModelFactory.kt`, not with `viewModel()` default
  constructors.
- UI tests are Compose tests under `app/src/androidTest/`; unit tests under
  `app/src/test/` use MockK and `kotlinx-coroutines-test`.
- `BuildConfig.API_URL` is the only API base URL; do not add a second constant.
- Run `mise run android-fmt` before committing Kotlin; the lint task runs Android
  Lint plus ktlint.
- Instrumented tests need a device/emulator and stay out of `mise run check`.
