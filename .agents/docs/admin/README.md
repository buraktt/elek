# Admin

[Back to the docs map](../index.md).

TanStack Start app in `admin/`: React 19, TypeScript, Tailwind, file-based
routing, Nitro output, npm.

- Pages: `admin/src/routes/`; the generated route tree is
  `admin/src/routeTree.gen.ts` (do not edit).
- Client API helpers: `admin/src/lib/api/`; auth wrapper:
  `admin/src/lib/fetchWithAuth.ts`. The app has no server code: it calls
  relative `/api/...` paths served by `workers/admin-api`.
- Auth and permissions: `admin/src/contexts/AuthContext.tsx` (`useAuth()`, with
  `can(permission)` and `refreshUser()`), `admin/src/lib/permissions.ts` (the
  permission keys the UI checks) and `admin/src/components/ProtectedRoute.tsx`
  (`permission` prop → "no access" card). Pages gate their write actions on the
  matching `.write` permission; the catalog, the roles and the account CRUD live
  in the admin API (`/api/permissions`, `/api/admin-users`), documented in
  `workers/admin-api/README.md` (§ Permissions).
- Deployment: static assets Worker from `admin/wrangler.jsonc`; see
  [`../infrastructure.md`](../infrastructure.md).
- UI primitives: `admin/src/components/ui/`. The palette is defined once in
  `admin/src/styles.css` (`@theme` + `--elek-*` tokens, light and dark) and every
  page uses those token utilities only; rules are in `admin/AGENTS.md` (§
  Styling).
- Environment variables: `VITE_S3_PUBLIC_URL` (build), `ADMIN_API_URL` (dev
  proxy only). The Admin API Worker's own variables are documented in
  `workers/admin-api/README.md`. Names only are in `.env.example`.

Commands: `mise run admin-install`, `admin-dev`, `admin-build`, `admin-serve`,
`admin-test`, `admin-lint`, `admin-fmt`, `admin-deploy`; the API Worker deploys
with `mise run admin-api-deploy`.

Deploy is a Workers static-assets deployment (`admin/wrangler.jsonc`), not
Vercel/Netlify and not a container. See [`../releases.md`](../releases.md).
Product rules for agents are in `admin/AGENTS.md`. Tests:
[`../testing.md`](../testing.md).
