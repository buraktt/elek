---
name: run-e2e
description: Run UI and end-to-end tests for the mobile apps.
---

# Run end-to-end tests

There are no admin end-to-end tests. iOS and Android have UI/instrumented
suites; they are not part of `mise run check`.

## iOS (macOS)

```bash
mise run ios-uitest
```

Uses target `elekUITests` on the destination in `IOS_DESTINATION`
(default `platform=iOS Simulator,name=iPhone 16`). The scheme pre-action needs
the environment files; see the `ios-environment` skill.

## Android

```bash
mise run android-itest
```

Runs `connectedAndroidTest`; start an emulator or attach a device first
(`adb devices`). `ANDROID_HOME` must point at the SDK.

Checklist:

- [ ] Simulator/emulator is running
- [ ] Environment files present for iOS
- [ ] UI test failure is reproduced at the lowest level that catches it
- [ ] `mise run test` still passes

See `.agents/docs/testing.md`.
