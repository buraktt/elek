# iOS

[Back to the docs map](../index.md).

SwiftUI app in `ios/`; Xcode project `ios/elek.xcodeproj`, schemes
`development`, `staging`, `production`. Unit target `elekTests`, UI target
`elekUITests`.

- App entry and navigation: `ios/elek/Main/`. `NavigationState.selectedTab` is a
  `HomeTab` case, never a raw index.
- Networking and auth: `ios/elek/API/` (`ApiService`, `TokenStorage`).
- Stores and shared models: `ios/elek/Common/`.
- Design tokens and shared view components: `ios/elek/Common/DesignSystem.swift`
  (`ElekColor`, `ElekRadius`, `ElekSpacing`, `Font.elek*`, `.elekCanvas()`,
  `ElekScreenHeader`, `SectionLabel`, `PastelCard`, `PastelPill`). The design is
  flat: no gradients, no shadows, no custom fonts. Screens take colors and fonts
  only from there; see [`../design.md`](../design.md). The palette is light-only
  (`UIUserInterfaceStyle` = Light) and the system bars are styled in
  `ElekAppearance.configure()` from `elekApp.init`.
- Screens by domain: `Authentication/`, `Feed/`, `Questions/`, `Chat/`,
  `Profile/`.
- Environment files and Firebase plist: [`environments.md`](environments.md).
- Push notification service extension source: `ios/NotificationService/`.
  It is not part of the Xcode project targets (see the note below).

## Note on NotificationService

`ios/NotificationService/` contains `NotificationService.swift` and `Info.plist`,
but `project.pbxproj` has no target for it. The target was absent in the source
repository, so the migration did not add one; adding the extension is a separate
change that must also add its target and embed it in the app.

## Rules

See `ios/AGENTS.md` in the folder for agents, singletons and the API/token
contract. Always use `LocalizedStrings` for UI copy; it is generated from `strings/strings.json`, shared with Android, so never edit it. `mise run ios-build` and
`ios-test` require macOS with Xcode; `ios-lint`/`ios-fmt` use SwiftFormat.

Testing: [`../testing.md`](../testing.md). Release and versioning:
[`../releases.md`](../releases.md).
