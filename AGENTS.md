# monorepo

One repository for the elek products. The API is the TypeScript Cloudflare
Worker in `workers/api`; the clients live in their own folders.

| Path | Product | Stack |
| --- | --- | --- |
| `workers/api/` | API for the mobile clients | TypeScript, Cloudflare Workers, D1, Vectorize, Wrangler |
| `workers/admin-api/` | Admin API (separate Worker) | TypeScript, Wrangler |
| `admin/` | Admin web app (Workers static assets) | TanStack Start SPA, React, TypeScript, npm |
| `ios/` | iOS app | Swift 5, SwiftUI, Xcode |
| `android/` | Android app | Kotlin, Jetpack Compose, Gradle |
| `infra/` | Infrastructure as code | OpenTofu, HCL |
| `migrations/d1/` | D1 schemas (control and tenant) | SQL |

There is no server to run outside Cloudflare. Data lives in D1, one database per
user plus the control database; vectors live in Vectorize. A Worker binding
cannot point at a database chosen at request time, so `workers/api/src/d1.ts`
reaches tenant databases over the D1 HTTP API. Topology and column rules:
`.agents/docs/infrastructure.md`; data layer: `.agents/docs/api/d1-migration.md`.

## Commands

Run everything through mise from the repository root.

```bash
mise install          # install pinned tools
mise run build        # build every product
mise run test         # unit tests; --brief prints only PASS/FAIL
mise run lint         # linters and formatter checks
mise run fmt          # apply formatters
mise run check        # admin lint/build/test, both Workers, tofu checks (CI gate)
mise run dev          # local D1 schemas, dev secrets, then both Workers + admin
mise run db-migrate   # apply migrations/d1/*.sql to the local dev databases
mise run db-migrate-remote  # control schema on the deployed databases (--tenants: every tenant)
mise run migrate-mongo      # import a MongoDB database or mongoexport dump into D1
mise run secrets-check
mise run workers-typecheck  # typecheck both Workers (infra/ is HCL: tofu validate)
mise run infra-up     # create/update D1, Vectorize, DNS, Worker secrets
mise run api-deploy / admin-api-deploy / admin-deploy
```

Infrastructure is code: `.agents/docs/infrastructure.md`. Do not create
Cloudflare resources by hand or commit deploy config outside `infra/` and the
`wrangler.jsonc` files.

Product tasks are prefixed: `api-*` (workers/api), `admin-*`, `admin-api-*`
(workers/admin-api), `ios-*`, `android-*`, `infra-*`. See `mise.toml` for the
full list. `mise run ios-*` needs macOS with Xcode; `android-*` needs an Android
SDK (the scripts use `ANDROID_HOME`).

## Git rules

- Branches: `feat/<name>`, `fix/<name>`, `chore/<name>`.
- Commits: Conventional Commits with a product scope, for example
  `feat(ios): add badge screen`, `fix(api): refresh token timeout`,
  `chore(admin): bump vite`. Put a tracking link on its own line in the body if
  the team uses one.
- Run `mise run hooks-install` once per clone. The pre-commit hook checks
  formatting of staged files and scans the staged diff for secrets.
- Do not commit `.env`, `GoogleService-Info.plist`, signing material or keys.

## License policy

Allowed: MIT, Apache-2.0, BSD-2-Clause, BSD-3-Clause, ISC, 0BSD, Unlicense,
CC0-1.0. Not allowed: GPL, AGPL, LGPL, source-available and non-commercial
licenses, and dependencies with no license. Run `mise run licenses` before
adding a dependency. Reports live in `.agents/docs/licenses/`.

## Skills

`.agents/skills/`: `api-endpoint`, `api-migration`, `api-bruno`, `ios-screen`,
`ios-environment`, `android-screen`, `admin-route`, `add-dependency`, `release`,
`run-e2e`.

Details, documentation rules and per-product maps: `.agents/docs/index.md`.
