---
name: android-screen
description: Add an Android screen with its ViewModel and unit test.
---

# Add an Android screen

1. Create the Compose screen in the feature package under
   `android/app/src/main/java/app/elek/elek/<feature>/`.
2. Add a `ViewModel` in the same package. Create it through
   `common/ViewModelFactory.kt`; do not add a default-constructor
   `viewModel()` call.
3. Reach the API through `ApiService`; keep the base URL in
   `BuildConfig.API_URL`.
4. Add a JVM unit test under `android/app/src/test/java/...` using MockK and
   `kotlinx-coroutines-test` for state and requests.
5. Add Compose UI tests under `android/app/src/androidTest/` only for flows unit
   tests cannot reach.
6. Verify:

```bash
mise run android-fmt
mise run android-lint
mise run android-test
mise run android-build
```

Checklist:

- [ ] ViewModel exposes immutable UI state
- [ ] Test covers loading, success and error state
- [ ] New dependency added to `gradle/libs.versions.toml`
- [ ] No Android context held in the ViewModel
- [ ] ktlint clean

See `.agents/docs/android/README.md` and `android/AGENTS.md`.
