---
name: ios-screen
description: Add an iOS screen with its view model and unit test, and add the files to the Xcode target.
---

# Add an iOS screen

1. Create the SwiftUI view under `ios/elek/<Feature>/` and a view model next to
   it when it owns state or requests.
2. Add both files to the `elek` target in `ios/elek.xcodeproj/project.pbxproj`
   (`PBXBuildFile`, `PBXFileReference`, group and Sources phase). A file on disk
   that is not in the target does not compile.
3. Add UI strings to `strings/strings.json` and run `mise run strings` (generates `LocalizedStrings`)
   and reference them; never inline user-visible literals.
4. Put the unit test in `ios/elekTests/` and add it to the `elekTests` target.
5. If the screen uses the API, go through `ApiService.shared`; do not create a
   second URLSession client.
6. Verify:

```bash
mise run ios-lint
mise run ios-test
mise run ios-build
```

Checklist:

- [ ] Files are members of the correct targets
- [ ] Test covers the view model state or request, not layout
- [ ] Strings come from `LocalizedStrings`
- [ ] No force unwraps added to the view body
- [ ] Runs on simulator with the `development` scheme

See `.agents/docs/ios/README.md` and `ios/AGENTS.md`.
