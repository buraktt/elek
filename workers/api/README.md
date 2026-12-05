# elek API Worker

The mobile clients' API, running as a Cloudflare Worker. It replaces the Go API
(`cmd/`, `pkg/`) endpoint for endpoint: the same paths, request bodies and
response bodies, so the iOS and Android apps do not change.

- **Data**: two D1 bindings. `DATA_DB` (`elek-<env>-data`) holds every product
  table, rows keyed by `user_id`; `CONTROL_DB` (`elek-<env>-control`) holds the
  admin users and sessions. Schema: every `migrations/d1/NNNN_data*.sql` and
  `NNNN_control*.sql` file, applied in numeric order.
- **Vectors**: a product-wide Cloudflare Vectorize index for question vectors,
  bound as `VECTORIZE_QUESTIONS`. Similar *questions* are answered by
  `workers/admin-api`, which owns the embedding and the index writes; this Worker
  binds the index but no route here calls it. Similar *users*
  (`GET /user/similar`) are an exact SQL query over `votes`, not a vector search.
- **Admin**: a separate Worker, `workers/admin-api`; the SPA is `admin/`.
- **Infrastructure**: OpenTofu in `infra/`.

## Layout

| Path | Purpose |
| --- | --- |
| `src/index.ts` | Worker entry point, route table, auth + error handling |
| `src/core.ts` | bindings, ids, time, base64, `ApiError` |
| `src/http.ts` | router, JSON helpers, pagination cursors, CORS |
| `src/auth.ts` | RS256 access tokens, PBKDF2 passwords, Google/Apple ID tokens |
| `src/d1.ts` | `DATA_DB` and `CONTROL_DB` query helpers (`queryAll`, `queryOne`, `exec`, `controlQueryAll`, `controlQueryOne`, `controlExec`) |
| `src/rows.ts` | row ↔ JSON mappers and the API models |
| `src/services.ts` | Vectorize, S3 presign, Mailjet, FCM |
| `src/data/*.ts` | one module per collection |
| `src/routes/*.ts` | one module per domain, each exporting `registerX(router)` |
| `test/` | `node --test` suites with an in-memory D1 (real SQLite with the migrations applied) |

## Commands

```bash
npm run typecheck   # tsc --noEmit
npm test            # node --test "test/**/*.test.ts"
npm run dev         # wrangler dev
npm run dry-run     # bundle without deploying
npm run deploy      # wrangler deploy --env prod
```

Bindings and vars live in `wrangler.jsonc`. Secrets are bound from the
account Secrets Store (`secrets_store_secrets`, names `<env>_<name>`) and
written from `secrets/<env>/` by `mise run secrets-sync -- <env>`.
