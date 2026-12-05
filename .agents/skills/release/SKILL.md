---
name: release
description: Record a version bump and run the release steps for one product.
---

# Release a product

1. Create a branch `chore/<name>` and record the intended version in a file
   named after the branch (for example `releases/chore-ios-1.2.md`). Do not edit
   the shared version file on the branch; parallel branches would conflict.
2. Run the product build and tests:

```bash
mise run check
mise run build
mise run secrets-check
```

3. On `main`, apply the version to the product's version file:
   - iOS: `MARKETING_VERSION` / `CURRENT_PROJECT_VERSION` in
     `ios/elek.xcodeproj/project.pbxproj`.
   - Android: `versionName` / `versionCode` in
     `android/app/build.gradle.kts`.
   - API: `version` in `workers/api/package.json`.
   - Admin: no version file today.
4. Build the release artifact and follow the deploy process in
   `.agents/docs/releases.md` (`wrangler deploy` for the API and the admin
   Workers, Xcode archive for iOS, `bundleRelease` for Android).

Checklist:

- [ ] Version recorded in the branch-named file
- [ ] `mise run check` passes
- [ ] Version applied only in the release commit on `main`
- [ ] Release notes mention the product and version
- [ ] Deploy uses the existing process, no new deploy job

See `.agents/docs/releases.md`.
