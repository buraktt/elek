# Infrastructure

[Back to the docs map](index.md).

Cloudflare stack. Data resources and DNS are declared in the OpenTofu module in
`infra/`; Worker code, bindings and routes are declared in each `wrangler.jsonc`
and deployed with Wrangler. Never create these resources by hand in the
dashboard.

## Topology

Each environment (`staging`, `prod`) has its own hosts under the `elek.app` zone.
Resource names use the environment key (`staging`, `prod`):

| Staging host | Prod host | Worker or resource | What it is |
| --- | --- | --- | --- |
| `api-staging.elek.app` | `api.elek.app` | `elek-<env>-api` | API for the mobile clients (`workers/api/`) |
| `sifter-staging.elek.app` | `sifter.elek.app` | `elek-<env>-admin` | Admin SPA, static assets only (`admin/`) |
| `sifter-staging.elek.app/api/*` | `sifter.elek.app/api/*` | `elek-<env>-admin-api` | Admin API, separate deployment (`workers/admin-api/`) |
| `assets-staging.elek.app` | `assets.elek.app` | R2 bucket `elek-<env>-assets` | Uploaded images, served by the R2 custom domain |

`sifter-<env>.elek.app/api/*` is a more specific route than `sifter-<env>.elek.app`,
so the admin UI and its API share an origin. The UI keeps calling relative
`/api/...` paths and the session cookie stays first-party. Do not move the admin
API to its own hostname unless you add CORS and a `Domain=` cookie; the SPA has no
credential handling for that.

The API is a Worker: `wrangler deploy` in `workers/api` publishes it, and it
serves every request itself. There is no container and no server outside
Cloudflare. Vectorize and the Cloudflare API (for Vectorize calls) are reached
over HTTPS with the Worker's vars and secrets. Uploads are presigned S3 requests
to the R2 bucket; clients read the objects from the assets host.

## Declared where

| Resource | Declared in |
| --- | --- |
| D1 databases `elek-<env>-data` and `elek-<env>-control`, with their schemas | `infra/` (`cloudflare_d1_database` + `terraform_data` running `wrangler d1 execute`) |
| Vectorize index `elek-<env>-questions` | `infra/main.tf` (`terraform_data` + `wrangler vectorize`, the provider has no index resource) |
| R2 bucket `elek-<env>-assets` and its custom domain | `infra/main.tf` (`cloudflare_r2_bucket`, `cloudflare_r2_custom_domain`) |
| DNS records of the Workers | Cloudflare, from each `wrangler.jsonc` Custom Domain; `infra/main.tf` only with `dns_mode = "workers_dev"` |
| Worker secrets (`ELEK_<ENV>_*`, shared `MAILJET_*`) | the account Secrets Store (one per account; id is the `secrets_store_id` input, names are `ELEK_<ENV>_<NAME>` or unprefixed for values shared by both environments); values written by `scripts/secrets-store-sync.sh` from `secrets/<env>/` and `secrets/shared/`, never in OpenTofu state |
| Account id and D1 ids in `wrangler.jsonc` | `scripts/wrangler-bind.mjs` in the deploy workflow, from `tofu output` |
| Worker scripts, routes and custom domains | each `wrangler.jsonc` + `wrangler deploy` |

`infra/README.md` documents the module, the CI order and the one-time bootstrap.

## Data model

### Two databases per environment

- Data: `elek-<env>-data`, binding `DATA_DB`. Every product table. A row a user
  owns carries that user's id in its owner column (`user_id`, or `created_by` /
  `user_id` as listed in `.agents/docs/api/d1-migration.md`).
- Control: `elek-<env>-control`, binding `CONTROL_DB`. Admin accounts and admin
  sessions only.

Both are bound in each `wrangler.jsonc`, so the Workers reach them without an
HTTP client. Schemas: every `migrations/d1/NNNN_data*.sql` and
`NNNN_control*.sql` file, applied in numeric order; `0001_data.sql` and
`0001_control.sql` are the base schemas. See `migrations/README.md`.

### Column conventions

Keep these mappings: the Worker, the schemas and the admin queries all rely on
them.

- The document id is `id TEXT PRIMARY KEY` (ksuid).
- Columns are `snake_case`; JSON answers keep the camelCase field names.
- Timestamps are `INTEGER` unix milliseconds, suffixed `_at`.
- Booleans become `INTEGER` 0/1.
- Arrays and free-form maps become JSON `TEXT` (`'[]'`, `'{}'` defaults).
- References keep the target suffix: `question` → `question_id`,
  `parent` → `parent_id`.
- Owner columns are `user_id` for user-owned rows.

### Vectors

Question vectors are the only vectors, in one per-environment Vectorize index
with the shared (empty) namespace:

| Index | Dimensions | Metric | Used for |
| --- | --- | --- | --- |
| `elek-<env>-questions` | 1024 | cosine | Question similarity (admin-api reads and writes it; vector id = question id; embeddings from `baai/bge-m3` on OpenRouter) |

User similarity (`GET /user/similar`) is not a vector search: it is one SQL query
over `votes` in the data database, ranked by shared answers. Do not reintroduce
hashed vote vectors — hash slots collided and a changed answer overwrote the old
value, so the ranking was neither exact nor monotone.

## Configuration

Worker bindings and plain vars live in each worker's `wrangler.jsonc`, per
environment (`env.staging`, `env.prod`). The account id and D1 database ids are
placeholders in git; `scripts/wrangler-bind.mjs` writes the real values in the CI
checkout only. Secrets are never in git or in OpenTofu state. The Workers bind
them through `secrets_store_secrets` to the account Secrets Store, with names
prefixed per environment (`ELEK_<ENV>_<NAME>`; the Mailjet values are shared and
unprefixed), which `scripts/secrets-store-sync.sh` fills from `secrets/<env>/`
and `secrets/shared/` on the operator's machine.

| Name | Where | Purpose |
| --- | --- | --- |
| `DATA_DB` | api and admin-api binding | Data D1 |
| `CONTROL_DB` | api and admin-api binding | Control D1 (admin accounts and sessions) |
| `SESSION_SECRET`, `OPENROUTER_API_KEY` (store `ELEK_<ENV>_*`) | admin-api secrets | Signing the `session` cookie; question embeddings (`baai/bge-m3` on OpenRouter) |
| `ENVIRONMENT` | admin-api var | Environment name |
| `VECTORIZE_QUESTIONS` | admin-api binding | Vectorize index `elek-<env>-questions` (similar questions) |
| `VECTORIZE_QUESTIONS` | api binding | Vectorize index `elek-<env>-questions`; no API token needed |
| `ENVIRONMENT`, `ADMIN_ORIGIN`, `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET_NAME`, `S3_PUBLIC_URL` | api vars | Environment, browser origin, R2 presigning and the public assets host |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` (store `ELEK_<ENV>_*`) | api secrets | R2 S3 credentials for presigned URLs; created and written by OpenTofu (`infra/main.tf`) |
| `JWT_PRIVATE_KEY`, `JWT_PUBLIC_KEY`, `GOOGLE_CLIENT_ID`, `APPLE_CLIENT_ID` (store `ELEK_<ENV>_*`) | api secrets | Access-token keys and OAuth audiences |
| `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY` (store `ELEK_<ENV>_*`) | api secrets | Sign in with Apple server key (the `.p8` as PEM or base64 PEM). Login trades the authorization code for a refresh token; `DELETE /user/deleteAccount` revokes it so the app leaves the user's Apple ID settings. The sync seeds every bound secret that has no file with `unset` (the bindings must exist before deploy); add `secrets/<env>/APPLE_*` and re-run it for real values |
| `MAILJET_*` (shared), `FCM_SERVICE_ACCOUNT_JSON` (store `ELEK_<ENV>_*`) | api secrets | Optional email and push |

Every other API variable in `.env.example` keeps its name;
`workers/api/src/core.ts` (`Env`) is the list the Worker reads.

## Cloudflare clients

`workers/api/src/d1.ts` is the only data-layer module; it wraps the bindings.
Vectorize is called through its Worker binding from `workers/api/src/services.ts`.
Do not add a second HTTP client.

```ts
const users = await queryAll<UserRow>(env, "SELECT * FROM users WHERE id = ?", [id]);
await exec(env, "UPDATE users SET name = ? WHERE id = ?", [name, id]);
const admins = await controlQueryAll<AdminRow>(env, "SELECT * FROM admin_users");

await upsertVectors(env, "questions", [{ id: questionId, values }]);
const matches = await queryVectors(env, "questions", values, 10);
```

Vectorize calls post NDJSON on upsert and JSON elsewhere. Callers own retries;
the clients return errors unchanged so a caller can branch on status 429.

## Data layer

D1 is the only data layer. The table layout and the ownership rules are documented
in [`.agents/docs/api/d1-migration.md`](api/d1-migration.md).

## Commands

| Task | What it does |
| --- | --- |
| `mise run infra-install` | download the Cloudflare provider (`tofu init -backend=false`) |
| `mise run infra-preview` | `tofu plan` |
| `mise run infra-up -- -var-file=environments/<env>.tfvars` | `tofu apply` (D1 databases and schemas, question Vectorize index, R2 assets bucket, DNS) |
| `mise run infra-validate` | `tofu fmt -check` and, after `infra-install`, `tofu validate` |
| `mise run db-migrate` | apply `migrations/d1/` schemas to the local dev databases |
| `mise run db-migrate-remote` | apply the schemas to the deployed data and control databases |
| `mise run api-deploy -- --env <env>` | `wrangler deploy --env <env>` for the API Worker |
| `mise run admin-deploy -- --env <env>` | build the SPA and deploy the admin assets Worker |
| `mise run admin-api-deploy -- --env <env>` | deploy the admin API Worker |

OpenTofu state lives in the `elek-tofu-state` R2 bucket through the `s3` backend
(`infra/versions.tf`), one key per environment (`infra/<env>/terraform.tfstate`),
never in the repository. `infra/README.md` has the module, the CI order and the
bootstrap steps.
