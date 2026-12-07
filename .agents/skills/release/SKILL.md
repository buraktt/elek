---
name: release
description: Record a version bump and run the release steps for one product.
---

# Release a product

1. On the task branch, record the bump. Do not edit a version file:

```bash
mise run version-bump -- <api|admin-api|admin|ios|android> <major|minor|patch|build>
```

   It writes `version-bumps/<product>/<branch>.txt` and commits that file.
   Bump each product one time for each branch, only when the change affects it.
2. Run the checks:

```bash
mise run check
mise run build
mise run secrets-check
```

3. After the merge, on `staging` or `main`, apply the pending bumps:

```bash
mise run version-release
```

   One commit for each product. iOS and Android also get build number + 1.
4. Build the release artifact and follow the deploy process in
   `.agents/docs/releases.md` (`wrangler deploy` for the API and the admin
   Workers, Xcode archive for iOS, `bundleRelease` for Android).

Checklist:

- [ ] Bump recorded with `version-bump` for each affected product
- [ ] No version file edited by hand
- [ ] `mise run check` passes
- [ ] Release notes mention the product and version
- [ ] Deploy uses the existing process, no new deploy job

See `.agents/docs/releases.md`.
