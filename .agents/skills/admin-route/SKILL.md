---
name: admin-route
description: Add an admin page and its data loading, with a Vitest test.
---

# Add an admin route

1. Add the page file under `admin/src/routes/`. TanStack Router regenerates
   `admin/src/routes/routeTree.gen.ts`; never edit it by hand.
2. Add the API route under `admin/src/routes/api/` and wrap every handler with
   `withAuth` from `admin/src/server/requireAuthMiddleware.ts`. Return 401 on
   auth failure; the middleware does it for you.
3. Put data access in `admin/src/server/` and client fetch helpers in
   `admin/src/lib/api/`.
4. Add the section to the sidebar in `admin/src/components/Header.tsx`.
5. Follow the form and message-component patterns in `admin/AGENTS.md`
   (`ErrorCard`, `SuccessCard`, `FilterBar`, timestamps at the top).
6. Add a Vitest test next to the code (`*.test.ts` / `*.test.tsx`) for the data
   mapping or validation logic.
7. Verify:

```bash
mise run admin-fmt
mise run admin-lint
mise run admin-test
mise run admin-build
```

Checklist:

- [ ] All new API handlers use `withAuth`
- [ ] `routeTree.gen.ts` is regenerated, not edited
- [ ] Test added for non-trivial logic
- [ ] Errors render through `ErrorCard`
- [ ] Sidebar link added

See `.agents/docs/admin/README.md` and `admin/AGENTS.md`.
