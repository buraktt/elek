# elek admin

The admin web app: a client-side only **TanStack Start** SPA (React, TypeScript,
Tailwind CSS, shadcn/ui) deployed as a **Cloudflare Workers static-assets
Worker**. It ships no server code.

The API it talks to is a separate Worker, `workers/admin-api`, served on the same
origin under `/api/*`. The UI always calls relative `/api/...` paths, so the
session cookie stays first-party and there is no CORS.

## Commands

| Command                        | What it does                                                                  |
| ------------------------------ | ----------------------------------------------------------------------------- |
| `npm install`                  | install dependencies                                                          |
| `npm run dev`                  | Vite dev server on <http://localhost:3000>; proxies `/api/*` to the admin API |
| `npm run build`                | SPA build into `dist/client` (shell HTML + JS + CSS)                          |
| `npm run preview`              | `wrangler dev`: serve `dist/client` the way the deployed Worker does          |
| `npm run deploy`               | `wrangler deploy` the default env (`elek-dev-admin`)                          |
| `npm run deploy -- --env prod` | deploy `elek-prod-admin`                                                      |
| `npm run serve`                | alias of `npm run preview` (kept for `mise run admin-serve`)                  |
| `npm run test`                 | Vitest                                                                        |
| `npm run lint`                 | ESLint, Prettier check, `tsc --noEmit`                                        |
| `npm run fmt`                  | apply Prettier                                                                |

Run `npm run build` before `npm run preview` or `npm run deploy`.

## Local development

The admin API is a different process. `vite.config.ts` proxies every `/api/*`
request to it:

```bash
ADMIN_API_URL=http://localhost:8787 npm run dev   # 8787 is the default target
```

Start `workers/admin-api` with `wrangler dev` (it listens on 8787), or point
`ADMIN_API_URL` at a deployed admin API.

## Deployment

`admin/wrangler.jsonc` declares the static-assets Worker:

- `elek-dev-admin`, and `elek-prod-admin` under `env.prod`.
- `assets.directory` = `./dist/client`, the SPA build output.
- `assets.not_found_handling` = `single-page-application`: unknown paths return
  `index.html`, so deep links such as `/questions` work after a reload.
- `assets.html_handling` = `auto-trailing-slash`.
- Public host is `admin.<zone>`, attached as a Workers Custom Domain by the
  `routes` entry in `wrangler.jsonc`; OpenTofu (`infra/`) only creates the DNS
  record when `dns_mode = "workers_dev"`.

`admin.<zone>/api/*` is a more specific route than the assets Worker's
`admin.<zone>/*`, so those requests go to `elek-<env>-admin-api` instead. Keep the
two on one hostname: there is no CORS and no cross-site cookie handling here.

## How data loading works

Every page fetches on the client. There are no route loaders, no server functions
and no API routes in this app.

- Request helpers live in `src/lib/api/`, one file per resource, and call
  `fetchWithAuth` with a relative `/api/...` path.
- Pages follow the `useEffect` + `useState` pattern: `loading`, `error` and the
  fetched data, rendering `ErrorCard` on failure.
- `src/contexts/AuthContext.tsx` keeps the signed-in user, checks the session
  cookie through `/api/*`, stores the user in `localStorage` and listens for
  `auth:session-expired` (dispatched by `fetchWithAuth` on a 401).

## Project structure

```
src/
├── components/          # Header, ProtectedRoute, shadcn/ui components
├── contexts/            # AuthContext
├── lib/
│   ├── api/             # typed fetch helpers, one file per resource
│   ├── fetchWithAuth.ts # fetch wrapper: 401 clears the stored user
│   ├── types.ts         # shared API types
│   └── utils.ts
├── routes/              # file-based routes (TanStack Router)
├── routeTree.gen.ts     # generated, never edit
├── router.tsx
└── styles.css
wrangler.jsonc           # static-assets Worker config
```

## Routing

File-based routing under `src/routes`; adding a file there regenerates
`src/routeTree.gen.ts` on the next `npm run dev` or `npm run build`. Never edit
the generated file.

## Styling and components

Tailwind CSS with the shadcn/ui components in `src/components/ui/`. Use the
shared `Button`, `ErrorCard`, `SuccessCard`, `FilterBar`, `Pagination` and
`Heading` components instead of ad-hoc markup; see `AGENTS.md` for the form and
filter conventions.

## Documentation

- [TanStack Start](https://tanstack.com/start)
- [TanStack Router](https://tanstack.com/router)
- [Wrangler configuration](https://developers.cloudflare.com/workers/wrangler/configuration/)
- [Workers static assets](https://developers.cloudflare.com/workers/static-assets/)
