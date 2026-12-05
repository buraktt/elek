# Android agent rules

Kotlin/Compose app under `android/`. Read `.agents/docs/android/README.md` for
the map.

- Keep the Gradle root at `android/`; do not add a second settings file at the
  repository root.
- New dependencies go into `android/gradle/libs.versions.toml` and are referenced
  through the catalog, not with literal coordinates in `app/build.gradle.kts`.
- Each screen gets a `ViewModel` in the same feature package; create ViewModels
  through `appViewModel { c -> ... }` from `common/ViewModelFactory.kt`, not with
  `viewModel()` default constructors. ViewModels hold no Android `Context`.
- Android mirrors the iOS app screen for screen (`ios/elek/`). When an iOS screen
  or API call changes, change the Android counterpart in the same task and keep
  the Turkish copy identical; there is no shared Kotlin module.
- Strings go to `res/values/strings_<area>.xml` with an `<area>_` prefix.
- UI tests are Compose tests under `app/src/androidTest/`; unit tests under
  `app/src/test/` use MockK and `kotlinx-coroutines-test`.
- `BuildConfig.API_URL` is the only API base URL; do not add a second constant.
- Colors, type, radii and spacing come from `ui/theme/Theme.kt`, `ui/theme/Type.kt`
  and `ui/theme/Pastel.kt`, shared components from `ui/components/`; see
  `.agents/docs/design.md`. The design is flat: no gradients, no shadows and no
  hand-written font families. Do not hardcode a color or a `fontSize` in a screen,
  and keep scaffolds transparent so the app canvas shows.
- Run `mise run android-fmt` before committing Kotlin; the lint task runs Android
  Lint plus ktlint.
- Instrumented tests need a device/emulator and stay out of `mise run check`.
