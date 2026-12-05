# API data layer: MongoDB → D1

[Back to the API docs](README.md) · [Infrastructure](../infrastructure.md)

The API is a Cloudflare Worker (`workers/api`) and there is no MongoDB left. The
Go API and its Mongo repositories (`cmd/`, `pkg/`) are gone; every endpoint is
ported.

## Layout

| Database | Name | Holds | Binding |
| --- | --- | --- | --- |
| data | `elek-<env>-data` | every product table; user-owned rows carry `user_id` | `DATA_DB` |
| control | `elek-<env>-control` | `admin_users` and `admin_sessions` | `CONTROL_DB` |

Both are bound in `wrangler.jsonc`. `workers/api/src/d1.ts` exposes `queryAll`,
`queryOne` and `exec` for `DATA_DB`, and `controlQueryAll`, `controlQueryOne` and
`controlExec` for `CONTROL_DB`.

`workers/admin-api` uses the same control database and the same data database.

## Tables

Every table of `migrations/d1/0001_data.sql` is in use by the Worker.

| Collection | Table | Owner column and notes |
| --- | --- | --- |
| users | `users` | `id`; profile image URL and age are computed in the Worker |
| identities | `identities` | `user_id`; unique `(provider, identity)`; password is `pbkdf2-sha256$...` |
| refresh_tokens | `refresh_tokens` | `user_id`; only the sha256 of the token is stored |
| categories | `categories` | shared; unique `label` |
| questions | `questions` | `created_by`; counters denormalized |
| questions.choices | `choices` | one row per choice; `position` keeps the order; the Worker increments `votes` in SQL |
| votes | `votes` | `user_id`; unique `(user_id, question_id)` |
| reactions | `reactions` | `user_id` |
| comments | `comments` | `created_by` |
| chats | `chats` | participants JSON; `created_by` |
| messages | `messages` | sender |
| followings | `followings` | `user_id` |
| blocked_users | `blocked_users` | `user_id` (the blocker) |
| badges | `badges` | `user_id` |
| device_tokens | `device_tokens` | `user_id`; unique token |
| feed_items | `feed_items` | read-only: nothing produces feed items yet (see below) |
| images | `images` | `created_by`; presigned S3 upload bookkeeping |

## Rules

1. **Every user-owned query is scoped by owner.** Writes and reads of a user's
   rows filter on `user_id` (or the owner column in the table above).
2. **Cross-user reads are single SQL queries** over `DATA_DB`. Sorting,
   pagination and aggregation happen in SQL. Use `src/data/users-read.ts` for user
   lookups instead of writing a new query.
3. **Categories exist once**, unique on `label`. Counters are stored on the row.
4. **Vectors are product-wide.** User and question vectors live in
   `elek-<env>-votes` (1536, dot-product) and `elek-<env>-questions` (1024,
   cosine), in the default namespace.
5. **Not-found semantics match Mongo**: a miss returns `null`, the handler then
   answers the same status and code the Go handler did.

## Applying the schema

```bash
mise run db-migrate            # local: data and control schemas on the dev databases
mise run db-migrate-remote     # data and control schemas on the deployed databases
```

`0001_data.sql` and `0001_control.sql` are the full schemas. Later changes are
new numbered files applied with `wrangler d1 execute` to the database they change.

Legacy data from the old layout is merged into `elek-<env>-data` by
`scripts/merge-tenants.mjs`. It is a one-off migration tool; the Workers read only the shared databases.

Local development uses the same two databases with the `local` wrangler
environment.

## Moving existing data

`migrations/mongo-to-d1` imports an old MongoDB database into this layout: live
via `--mongo-uri`, or offline from `mongoexport` dumps via `--input`. It writes
`data.sql` and `control.sql` for `wrangler d1 execute`, or with `--apply` writes
through the D1 HTTP API into the existing databases.

```bash
mise run migrate-mongo -- --help
cd migrations/mongo-to-d1 && npm test    # offline mapping tests
```

The tool's README has the per-collection mapping and the caveats. Two
consequences an operator must know: old bcrypt password hashes cannot verify in a
Worker (users reset; admin accounts are listed in
`users-needing-password-reset.txt` and reseeded with `mise run admin-api-seed`),
and a row whose owner or parent is missing from the source is skipped and reported.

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
