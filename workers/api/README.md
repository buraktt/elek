# elek API Worker

The mobile clients' API, running as a Cloudflare Worker. It replaces the Go API
(`cmd/`, `pkg/`) endpoint for endpoint: the same paths, request bodies and
response bodies, so the iOS and Android apps do not change.

- **Data**: Cloudflare D1, one database per user, plus a control database with
  the tenant registry (`src/d1.ts`, `migrations/d1/`).
- **Vectors**: Cloudflare Vectorize, product-wide (one index for user similarity,
  one for question similarity) instead of Qdrant.
- **Admin**: a separate Worker, `workers/admin-api`; the SPA is `admin/`.
- **Infrastructure**: OpenTofu in `infra/`.

## Layout

| Path | Purpose |
| --- | --- |
| `src/index.ts` | Worker entry point, route table, auth + error handling |
| `src/core.ts` | bindings, ids, time, base64, `ApiError` |
| `src/http.ts` | router, JSON helpers, pagination cursors, CORS |
| `src/auth.ts` | RS256 access tokens, PBKDF2 passwords, Google/Apple ID tokens |
| `src/d1.ts` | control binding, tenant HTTP client, provisioning, fan-out |
| `src/rows.ts` | row ↔ JSON mappers and the API models |
| `src/services.ts` | Vectorize, embeddings, S3 presign, Mailjet, FCM |
| `src/schema.ts` | generated copy of `migrations/d1/0001_tenant.sql` |
| `src/data/*.ts` | one module per collection |
| `src/routes/*.ts` | one module per domain, each exporting `registerX(router)` |
| `test/` | `node --test` suites with an in-memory D1 + Vectorize fake |

## Commands

```bash
npm run typecheck   # tsc --noEmit
npm test            # node --test "test/**/*.test.ts"
npm run dev         # wrangler dev
npm run dry-run     # bundle without deploying
npm run deploy      # wrangler deploy --env prod
npm run gen:schema  # regenerate src/schema.ts from migrations/d1/0001_tenant.sql
```

Bindings and vars live in `wrangler.jsonc`; secrets are set with
`wrangler secret put` (list in the file and in `.env.example`).
