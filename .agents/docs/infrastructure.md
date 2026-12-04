# Infrastructure

[Back to the docs map](index.md).

Cloudflare stack. Data resources and DNS are declared in the OpenTofu module in
`infra/`; Worker code, bindings and routes are declared in each `wrangler.jsonc`
and deployed with Wrangler. Never create these resources by hand in the
dashboard.

## Topology

| Public host | Worker | What it is |
| --- | --- | --- |
| `api.<zone>` | `elek-<env>-api` | API for the mobile clients (`workers/api/`) |
| `admin.<zone>` | `elek-<env>-admin` | Admin SPA, static assets only (`admin/`) |
| `admin.<zone>/api/*` | `elek-<env>-admin-api` | Admin API, separate deployment (`workers/admin-api/`) |

`admin.<zone>/api/*` is a more specific route than `admin.<zone>/*`, so the
admin UI and its API share an origin. The UI keeps calling relative `/api/...`
paths and the session cookie stays first-party. Do not move the admin API to its
own hostname unless you add CORS and a `Domain=` cookie; the SPA has no
credential handling for that.

The API is a Worker: `wrangler deploy` in `workers/api` publishes it, and it
serves every request itself. There is no container and no server outside
Cloudflare. The data plane (D1, Vectorize, the Cloudflare API for provisioning)
is reached over HTTPS with the Worker's vars and secrets.

## Declared where

| Resource | Declared in |
| --- | --- |
| D1 databases `elek-<env>-control` and `elek-<env>-u-<tenantKey>`, with the control and tenant schemas | `infra/tenants.tf`, `infra/main.tf` (`cloudflare_d1_database` + `terraform_data` running `wrangler d1 execute`) |
| Vectorize indexes `elek-<env>-questions` and `elek-<env>-votes` | `infra/main.tf` (`terraform_data` + `wrangler vectorize`, the provider has no index resource) |
| Worker secrets `SESSION_SECRET`, `CLOUDFLARE_D1_API_TOKEN`, `CLOUDFLARE_API_TOKEN` | `infra/main.tf` (`terraform_data` + `wrangler secret put`), values from `infra/variables.tf` |
| DNS records of `api.`, `admin.`, `admin-api.<base_domain>` | `infra/main.tf` (`cloudflare_dns_record`), only when `dns_mode = "workers_dev"` |
| Worker scripts, routes and custom domains | each `wrangler.jsonc` + `wrangler deploy` |

`infra/README.md` documents why the two fallbacks exist and how a first deploy
of an environment is sequenced.

## Data model

### Database per user

Every user owns one D1 database:

- Control plane: `elek-<env>-control`, owned by OpenTofu.
- Tenant: `elek-<env>-u-<tenantKey>`, where `tenantKey` is the user's ksuid.

`tenants` in the control database maps `tenant_key` to the D1 database id, the
database name and the Vectorize namespace. Nothing may guess a tenant database
id; always resolve it through `tenants`.

A D1 binding cannot point at a database chosen at request time. Only the control
database is bound (`CONTROL_DB`). Tenant databases are reached through the D1
HTTP API with `CLOUDFLARE_ACCOUNT_ID` and a scoped `CLOUDFLARE_D1_API_TOKEN`
(D1 Read + D1 Write). This is why both Workers use `workers/api/src/d1.ts` /
`workers/admin-api/src/d1.ts` instead of a raw binding.

Tenants are declared in `infra/tenants.yaml`. Adding a user means adding a
tenant, then `mise run infra-up`. `mise run infra-tenant-add <userId>` does both
and applies the tenant schema.

Schemas: `migrations/d1/0001_control.sql` and the tenant files
`migrations/d1/NNNN_tenant*.sql`, applied in order.
OpenTofu applies both with `wrangler d1 execute` after creating a database — the
control schema to `elek-<env>-control`, the tenant schema to every
`elek-<env>-u-<tenantKey>`; it is versioned in `schema_migrations` inside each
tenant. Every statement is `IF NOT EXISTS`, so a re-apply is safe.

### Column conventions

Keep these mappings: the Worker, the schemas and the admin queries all rely on
them.

- The document id is `id TEXT PRIMARY KEY` (ksuid).
- Columns are `snake_case`; JSON answers keep the camelCase field names.
- Timestamps are `INTEGER` unix milliseconds, suffixed `_at`.
- Booleans become `INTEGER` 0/1.
- Arrays and free-form maps become JSON `TEXT` (`'[]'`, `'{}'` defaults).
- References keep the target suffix: `user` → `user_id`, `question` →
  `question_id`, `parent` → `parent_id`.

### Vectors

Vectors live in Vectorize indexes. Indexes are per environment, not per tenant,
and the Worker uses the shared (empty) namespace because user similarity compares
every user:

| Index | Dimensions | Metric | Used for |
| --- | --- | --- | --- |
| `elek-<env>-questions` | 1024 | cosine | Question similarity in the admin |
| `elek-<env>-votes` | 1536 | dot-product | User similarity from votes |

Vectorize caps a vector at 1536, so vote vectors are 1536 dimensions with a hash
scheme; expect hash collisions and treat similarity as a ranking, not a
distance. Do not raise the dimension count.

## Configuration

Worker bindings and plain vars live in each worker's `wrangler.jsonc`; secrets
are declared in `infra/variables.tf` and read from `terraform.tfvars` or
`TF_VAR_*`, never committed. They are uploaded with `wrangler secret put` by a
`terraform_data` step, because the provider has no Worker-secret resource.

| Name | Where | Purpose |
| --- | --- | --- |
| `CONTROL_DB` | admin-api binding | Control-plane D1 |
| `CLOUDFLARE_ACCOUNT_ID` | admin-api var | D1 REST calls |
| `CLOUDFLARE_D1_API_TOKEN` | admin-api secret | D1 REST calls |
| `SESSION_SECRET` | admin-api secret | Signing the `session` cookie |
| `CONTROL_DB` | api binding | Control-plane D1 (registry, sessions) |
| `CLOUDFLARE_API_TOKEN` | api secret | D1 provisioning + Vectorize REST calls |
| `CLOUDFLARE_ACCOUNT_ID` | api var | Account that owns the tenant databases and indexes |
| `VECTORIZE_USERS_INDEX` / `VECTORIZE_QUESTIONS_INDEX` | api vars | Index names |

Every other API variable in `.env.example` keeps its name;
`workers/api/src/core.ts` (`Env`) is the list the Worker reads.

## Cloudflare clients

`workers/api/src/d1.ts` and `workers/admin-api/src/d1.ts` are the only places
that talk to the Cloudflare REST API. Do not add a second HTTP client.

```ts
const databaseId = await tenantDatabaseOf(env, userId);
const users = await queryAll<UserRow>(env, databaseId, "SELECT * FROM users WHERE id = ?", [id]);
await exec(env, databaseId, "UPDATE users SET name = ? WHERE id = ?", [name, id]);

const tenant = await tenantOf(env, tenantKey); // tenant.databaseId, tenant.databaseName
const tenants = await listTenants(env);

await upsertVectors(env, "votes", [{ id: userId, values }]);
const matches = await queryVectors(env, "votes", values, 10);
```

The tenant client posts SQL to `/accounts/{account}/d1/database/{database}/query`
and returns rows as `Record<string, unknown>`. `provisionTenant` creates the
database through the same API, applies the tenant migrations (`src/schema.ts`) and
writes the registry row; `deleteTenant` drops it again. Vectorize calls post
NDJSON on upsert and JSON elsewhere. Callers own retries; the clients return
errors unchanged so a caller can branch on status 429.

## Data layer

D1 is the only data layer; there is no backend switch. The table layout, the
fan-out rules and the row helpers are documented in
[`.agents/docs/api/d1-migration.md`](api/d1-migration.md).

## Commands

| Task | What it does |
| --- | --- |
| `mise run infra-install` | download the Cloudflare provider (`tofu init`) |
| `mise run infra-preview` | `tofu plan` for the configured environment |
| `mise run infra-up` | `tofu apply` (D1 databases and schemas, Vectorize indexes, DNS, Worker secrets) |
| `mise run infra-tenant-add <userId>` | declare a tenant, provision its D1, apply the schema |
| `mise run infra-validate` | `tofu fmt -check` and, after `infra-install`, `tofu validate` |
| `mise run db-migrate` | apply `migrations/d1/*.sql` to the local dev databases |
| `mise run db-migrate-remote [-- --tenants]` | apply the control schema (and optionally every tenant schema) on the deployed databases |
| `mise run migrate-mongo` | import MongoDB or `mongoexport` dumps into D1 (see `migrations/mongo-to-d1`) |
| `mise run api-deploy` | `wrangler deploy` the API Worker |
| `mise run admin-deploy` | build the SPA and deploy the admin assets Worker |
| `mise run admin-api-deploy` | deploy the admin API Worker |

OpenTofu state lives in the `elek-tofu-state` R2 bucket through the `s3`
backend (`infra/versions.tf`), one state key per environment, never in the
repository. `infra/README.md` has the resource list, the migration/secrets/DNS
wiring and the provider limits.
