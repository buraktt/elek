# Deployment preview (compose)

[Back to the docs map](index.md).

Production is Cloudflare-only: `wrangler deploy` publishes the Workers and no
server of this repository runs outside Cloudflare
([`infrastructure.md`](infrastructure.md)). `compose.yml` in the repository root
is the one exception and only for a Hausmeister deployment: it runs the same code
as a container preview, so a browser can use the admin app and the API without a
Cloudflare account.

## What the stack runs

| Service | Image | Port with a URL | What it is |
| --- | --- | --- | --- |
| `admin` | `admin/Dockerfile` | 3000 | Caddy serves the SPA that `npm run build` writes to `dist/client` and proxies `/api/*` to `admin-api`. That is the single origin of `sifter-<env>.elek.app` (see `admin/wrangler.jsonc`). |
| `admin-api` | `workers/admin-api/Dockerfile` | none | `wrangler dev` of the admin API Worker in the `local` environment. |
| `api` | `workers/api/Dockerfile` | 8788 | `wrangler dev` of the API Worker in the `local` environment; `GET /health` answers there. |

These are not deployed Workers: Wrangler's local mode emulates D1, Vectorize and
the Secrets Store inside the container. `scripts/compose-worker-start.sh` applies
`migrations/d1/*.sql` and seeds the dev-only secrets of `scripts/dev-secrets.sh`
at every start, so an empty state volume comes up with the schemas the code
needs.

## Constraints

- Wrangler state lives in the named volumes `admin-api-state` and `api-state`
  (mounted at `/app/.wrangler`). The two Worker containers must not share one
  volume: two `workerd` processes on one local D1 file fail with `SQLITE_BUSY`
  (see the ordering comment in `scripts/dev.sh`).
- The SPA only calls relative `/api/...` paths, so it needs the Caddy proxy in
  front of `admin-api`. Do not publish the admin API on a separate host name.
- `admin-api` seeds the back-office account `admin@elek.local` at start. When
  `ADMIN_PASSWORD` is `unset` or empty, the start generates a password for that
  start and prints it in the deployment log.
- No secret value is in `compose.yml`. `ADMIN_PASSWORD` and
  `OPENROUTER_API_KEY` are read with `${NAME:-default}`, and `unset` is the
  sentinel the code already treats as an empty secret
  (`workers/admin-api/src/secrets.ts`).
- `scripts/db-migrate.sh` and `scripts/dev-secrets.sh` resolve the repository
  root from their own path, not from `git rev-parse`: the images copy them
  without a `.git` directory.

## Run the stack locally

```bash
docker compose up --build   # admin on http://localhost:3000, API on :8788
```
