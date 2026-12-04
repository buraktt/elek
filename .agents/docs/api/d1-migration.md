# API data layer: MongoDB → D1

[Back to the API docs](README.md) · [Infrastructure](../infrastructure.md)

The API is a Cloudflare Worker (`workers/api`) and there is no MongoDB left. The
Go API and its Mongo repositories (`cmd/`, `pkg/`) are gone; every endpoint is
ported, so there is no backend switch any more.

## Layout

| Database | Name | Holds | Driver |
| --- | --- | --- | --- |
| control | `elek-<env>-control` | `tenants` registry, admin accounts and admin sessions | `CONTROL_DB` binding |
| tenant | `elek-<env>-u-<userId>` | every document the user owns | D1 HTTP API with a scoped token |

A Worker binding cannot point at a database chosen at request time, so only the
control database is bound (`wrangler.jsonc`). `workers/api/src/d1.ts` reaches the
tenant databases over the D1 HTTP API and resolves the id through the `tenants`
table; the registry list is cached in the isolate for 60 s. Registration calls
`provisionTenant`, which creates the database through the Cloudflare API, applies
the tenant migrations `migrations/d1/*_tenant*.sql` (`src/schema.ts` is generated
from those files) and writes the registry row. Account deletion drops the database again.

`workers/admin-api` uses the same control database and the same fan-out rules for
its cross-user listings.

## Tables

Every table of `migrations/d1/*_tenant*.sql` is in use by the Worker.

| Collection | Table | Notes |
| --- | --- | --- |
| users | `users` | profile image URL and age are computed in the Worker |
| identities | `identities` | unique `(provider, identity)`, password is `pbkdf2-sha256$…` |
| refresh_tokens | `refresh_tokens` | only the sha256 of the token is stored |
| categories | `categories` | written to every tenant, read back folded by id |
| questions | `questions` | counters denormalized |
| questions.choices | `choices` | one row per choice, `position` keeps the order; the Worker increments `votes` in SQL |
| votes | `votes` | unique `(user_id, question_id)` |
| reactions | `reactions` | |
| comments | `comments` | |
| chats | `chats` | participants JSON, owned by the creator's database |
| messages | `messages` | |
| followings | `followings` | |
| blocked_users | `blocked_users` | |
| badges | `badges` | |
| device_tokens | `device_tokens` | unique token |
| feed_items | `feed_items` | read-only: nothing produces feed items yet (see below) |
| images | `images` | presigned S3 upload bookkeeping |

## Rules that follow from one database per user

1. **Writes go to the caller's own database** (`tenantDatabaseOf(env, userId)`).
   A row that belongs to a user is stored in that user's database.
2. **Reads across users fan out.** `fanout(env, fn)` runs one query per tenant in
   parallel and flattens the result; `fanoutFirst` stops at the first hit. Use
   `src/data/users-read.ts` for user lookups instead of writing a new fan-out.
   Every fan-out costs one D1 query per tenant; the comment at each call site
   says so.
3. **Aggregates are folded in the Worker.** There is no cross-database join: sum,
   sort and paginate after the fan-out. Categories are the reference case — one
   copy per tenant, folded by id, counters summed.
4. **Vectors are product-wide.** User and question vectors live in
   `elek-<env>-votes` (1536, dot-product) and `elek-<env>-questions` (1024,
   cosine) in the default namespace: similarity compares users with each other,
   so a namespace per tenant would make it blind.
5. **Not-found semantics match Mongo**: a miss returns `null`, the handler then
   answers the same status and code the Go handler did.

## Applying the schema

`migrations/d1/*.sql` is the only definition of both databases.

```bash
mise run db-migrate            # local: control + the shared local tenant database
mise run db-migrate-remote     # control schema on the deployed databases
mise run db-migrate-remote -- --tenants   # also every tenant registered in the control DB
```

Tenant files go through `scripts/tenant-migrate.sh`: `0001_tenant.sql` is always
applied, every later file once (versions recorded in `schema_migrations` are
skipped), which is what allows steps like `DROP COLUMN`.

`mise run dev` runs the local one for you. Local development has no D1 HTTP API,
so with `LOCAL_TENANTS=1` (the `local` wrangler environment only) both Workers
send every tenant query to one bound database, `elek-dev-tenant`.

## Moving existing data

`migrations/mongo-to-d1` imports an old MongoDB database into this layout: live
via `--mongo-uri`, or offline from `mongoexport` dumps via `--input`. It writes
`control.sql` plus one `<tenantKey>.sql` per user for
`wrangler d1 execute … --file`, or with `--apply` writes through the D1 HTTP API
and creates missing tenant databases.

```bash
mise run migrate-mongo -- --help
cd migrations/mongo-to-d1 && npm test    # offline mapping tests
```

Ownership rules for the import (which row goes into whose database) are the ones
in the table above; the tool's README has the per-collection mapping. Two
consequences an operator must know: old bcrypt password hashes cannot verify in a
Worker (users reset; admin accounts are listed in
`users-needing-password-reset.txt` and reseeded with `mise run admin-api-seed`),
and a chat/question whose owner no longer exists is skipped and reported.

## Known gaps

No Worker equivalent yet; each is marked with a comment at the call site.

- **Feed generation.** The Go API built `feed_items` from events in an async
  consumer. The Worker only reads the table, so the feed stays empty until an
  event pipeline (Queue + consumer Worker) exists.
- **Thumbnails and image moderation.** The Go API queued a thumbnail job and an
  NSFW check; finalizeUploadImage now stores the upload without them.
- **Rate limiting / Sentry.** The Redis limiter and Sentry middleware are not
  ported; the Worker has no counter store and no error reporting yet.
- **Password hashes.** Identities are re-hashed as `pbkdf2-sha256` (210k). Legacy
  bcrypt hashes from Mongo do not verify in a Worker (no blowfish), so those
  users must reset their password.
- **Similarity vectors of imported users.** The importer cannot rebuild them:
  `workers/api` recomputes a user's vector on their next vote, so imported users
  are invisible to similarity until then (backfill is a follow-up).
- **Brute-force protection on the vote counters** and the daily vote badge were
  tied to Redis counters and are not implemented.
