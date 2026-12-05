---
name: add-dependency
description: Add a dependency to any product after checking its license, then commit the refreshed license report.
---

# Add a dependency

1. Check the license against the policy in `.agents/docs/index.md`: MIT,
   Apache-2.0, BSD-2/3-Clause, ISC, 0BSD, Unlicense and CC0-1.0 are allowed.
   GPL, AGPL, LGPL, source-available, non-commercial and unlicensed are not. If
   it is not allowed, do not add it.
2. Add it with the product's manager:
   - API: `npm --prefix workers/api install <package>`; commit
     `workers/api/package-lock.json`.
   - Admin API: `npm --prefix workers/admin-api install <package>`; commit
     `workers/admin-api/package-lock.json`.
   - Admin: `npm --prefix admin install <package>`, which updates
     `package-lock.json`.
   - Android: add a version and library to `android/gradle/libs.versions.toml`,
     then reference it from `app/build.gradle.kts`.
   - iOS: add the Swift package in Xcode; commit `Package.resolved`.
3. Refresh and commit the reports:

```bash
mise run licenses
git add .agents/docs/licenses
```

4. Run the product checks, for example `mise run admin-lint && mise run admin-test`.

Checklist:

- [ ] License checked before adding
- [ ] Lock file committed
- [ ] `mise run licenses` report committed
- [ ] No dependency removed to work around the policy
- [ ] Product tests pass

See `.agents/docs/index.md` (license policy) and `.agents/docs/licenses/`.
