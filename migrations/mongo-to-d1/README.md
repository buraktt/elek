# mongo-to-d1

Import an old MongoDB database (or a directory of `mongoexport` output) into the
D1 layout the Workers read: the control database `elek-<env>-control` with the
`tenants` registry and admin accounts, plus one database per user
(`elek-<env>-u-<tenantKey>`).

The tool is self-contained Node ESM. Its only dependency is `mongodb`
(Apache-2.0) as a **devDependency**, imported lazily and only for
`--mongo-uri`; `--input` (dump) mode works without it and without a network.
Nothing here runs in a Worker.

- Target schema: [`../d1/0001_control.sql`](../d1/0001_control.sql),
  [`../d1/0001_tenant.sql`](../d1/0001_tenant.sql) and the later `NNNN_tenant*.sql`
  files.
- Row conventions: `workers/api/src/rows.ts` (snake_case, unix-ms INTEGER
  timestamps, booleans as 0/1, JSON text for arrays/objects).
- Ownership rules: `workers/api/src/data/*.ts` and
  `workers/admin-api/src/{users,questions,categories}.ts`.

## Install and run

```bash
cd migrations/mongo-to-d1
npm install                 # installs the mongodb driver, writes package-lock.json
npm test                    # offline node --test suite
```

From the repository root, the `mise` task wraps the CLI:

```bash
mise run migrate-mongo -- --help
# or
scripts/migrate-mongo.sh --help
```

Both change into `migrations/mongo-to-d1` before running (like the other repo
scripts), so paths passed to `--input`, `--out` and `--tenant-ids` are relative
to that directory. Use absolute paths if you run the task from elsewhere.

## Dump mode (offline)

`mongoexport` one file per collection, then import the directory:

```bash
mongoexport --uri "$MONGO_URI" --collection users      --out dumps/elek/users.json
mongoexport --uri "$MONGO_URI" --collection identities --out dumps/elek/identities.json
# ... one file per collection listed in the mapping below

cd migrations/mongo-to-d1
node index.mjs --input ../../dumps/elek --out out --tenant-ids tenants.json --dry-run
node index.mjs --input ../../dumps/elek --out out --tenant-ids tenants.json
```

Each `<collection>.json` may be NDJSON (the `mongoexport` default) or a JSON
array. Extended JSON (`$oid`, `$date`, `$numberLong`, …) is understood.

The output directory gets:

| File | Content |
| --- | --- |
| `control.sql` | `tenants` registry rows, `admin_users`, `admin_sessions` |
| `<tenantKey>.sql` | all rows of that user's database, in dependency order |
| `users-needing-password-reset.txt` | admin e-mails whose bcrypt hash cannot be used |
| `report.json` | counts per collection/tenant, resolved database ids, warnings |

Apply files with wrangler (the header of each file prints the exact command):

```bash
wrangler d1 execute elek-dev-control      --remote --file out/control.sql
wrangler d1 execute elek-dev-u-<tenantKey> --remote --file out/<tenantKey>.sql
```

`--tenant-ids <file>` supplies the registry database ids that the dump cannot
know. It accepts an object map or an array:

```json
{ "<tenantKey>": "<d1-database-id>" }
```

```bash
wrangler d1 execute elek-dev-control --remote \
  --command "SELECT tenant_key, d1_database_id FROM tenants" --json > tenants.json
```

Dump mode refuses to write `control.sql` without ids for the imported users.
`--placeholder-tenant-ids` writes deterministic UUID-shaped placeholders for a
rehearsal dump; they are **not** real D1 ids, so the registry must be rewritten
before the API can reach those databases.

## Apply mode (D1 HTTP API)

```bash
export CLOUDFLARE_ACCOUNT_ID=...
export CLOUDFLARE_API_TOKEN=...        # D1 Edit permission
node index.mjs --mongo-uri "$MONGO_URI" --mongo-db elek --apply --env prod
```

`--apply` reads the registry from `elek-<env>-control`, creates missing tenant
databases through `POST /accounts/{account}/d1/database`, applies
every `migrations/d1/*_tenant*.sql` to a database that is not registered yet, writes
the tenant rows, then the control rows (registry + admins). Existing registry ids
are reused, so a failed run can be retried. It fails before any network call when
the credentials are missing.

`--apply` does not need `--tenant-ids`: existing registry ids are reused and new
databases get the id Cloudflare returns. It writes
`out/users-needing-password-reset.txt` and `out/report.json` (`--out`, default
`out`); it does not write SQL files.

## Other flags

| Flag | Meaning |
| --- | --- |
| `--only users,identities,…` | import a subset of collections |
| `--dry-run` | print rows per collection/tenant, write nothing |
| `--env dev\|prod` | database naming, default `dev` |
| `--mongo-db <name>` | Mongo database name, default `$MONGO_DB` or `elek` |
| `--out <dir>` | dump/report directory, default `out` |

`--only` does not pull in dependencies. Importing `identities`, `refresh_tokens`,
`votes`, `device_tokens` or `messages` on their own works only when the parent
rows (`users`, `questions`, `chats`) already exist in the target databases; the
tool prints a note and still writes the rows, because their foreign keys are
enforced by D1.

## Mapping: which row lands where

The database is chosen by the ported Worker code, not by the old shared Mongo
collection. “user database” is `elek-<env>-u-<userId>`.

| Mongo collection | D1 table | Database | Field notes |
| --- | --- | --- | --- |
| `users` | `users` | the user's own database | also one `tenants` registry row (control) |
| `identities` | `identities` | `identity.user`'s database | `data` → JSON; password copied as-is |
| `refresh_tokens` | `refresh_tokens` | token owner's database | `id` becomes `sha256(old _id)` (when `_id` is the old 64-hex token) because the Worker looks the row up by the hash of the presented token |
| `questions` | `questions` | `createdBy`'s database | `choices` → one `choices` row each (`position` = array index; a choice without `_id` is skipped with a warning); `approvedAt`/`approvedBy`; `sentence`; `targetLabel`/`moderationLabels` → `target_label`; `transferModeratedAt`/`By` are accepted as fallbacks |
| `votes` | `votes` | voter's database | unique `(user_id, question_id)`; the question usually lives elsewhere |
| `categories` | `categories` | **every** known tenant database | one copy per tenant, same id/timestamps/counters (the Worker folds by id) |
| `reactions` | `reactions` | `user`'s database | |
| `comments` | `comments` | `createdBy`'s database | |
| `chats` | `chats` | `participants[0].userId`'s database (creator) | `participants` → JSON with `userId` + `lastViewedAt` only; display fields are hydrated by the Worker |
| `messages` | `messages` | the chat owner's database | `replyTo` → `reply_to` |
| `followings` | `followings` | `user`'s database | `parent` → `parent_id` |
| `blocked_users` | `blocked_users` | `userId`'s database | |
| `badges` | `badges` | `user`'s database | `meta` → JSON; `expiresAt` → `expires_at` |
| `device_tokens` | `device_tokens` | `user`'s database | duplicates per token in one database are skipped |
| `feed` (or `feed_items`) | `feed_items` | first id of `entities` (else `users`) that is a user | the Go feed producer is gone; the Worker only reads this table |
| `images` | `images` | `createdBy`'s database | rows only, the S3 objects are not copied |
| `admin_users` | `admin_users` | control | password replaced with an unusable hash |
| `admin_sessions` (or legacy `sessions`) | `admin_sessions` | control | `userId`/`adminUserId` → `admin_user_id`, `tenant_key` = `''` |
| — | `tenants` | control | one row per imported user, database name `elek-<env>-u-<userId.toLowerCase()>` |

Ids are kept unchanged (the app's ids); only refresh-token ids are hashed for the
reason above. Denormalized counters (`votes`, `skips`, `likes`, `dislikes`,
`comments`, `questions`) are copied as-is. Dates become unix milliseconds,
booleans 0/1, arrays/objects JSON text.

Rows a user owns live in that user's database; cross-user reads are fan-outs in
the Worker. A document whose owner/parent is missing from the source is skipped
and counted in `report.json` — it is never moved into a guessed database.

## Caveats an operator must know

- **Passwords.** The old bcrypt hashes in `identities` (and the admin accounts)
  do not verify in a Worker: WebCrypto cannot compute bcrypt. Identity rows keep
  the old hash, so those users must reset their password. `admin_users` rows get
  `bcrypt-migrated$<sha256>` and their e-mails are listed in
  `users-needing-password-reset.txt`; reseed them with
  `mise run admin-api-seed` (PBKDF2-SHA256).
- **Vectors.** User-similarity vectors and question embeddings live in Vectorize,
  not in Mongo. This tool imports no vectors and invents none. `workers/api`
  rebuilds a user's vector on their next vote; a one-off backfill of all users
  is a follow-up.
- **Admin sessions are inert.** The new Worker signs the `session` cookie with
  `SESSION_SECRET`; imported rows have no signed cookie, so admins sign in again
  after the import.
- **Admin accounts come from the `admin_users` collection.** The old admin app
  authenticated product users by a `roles` field on their Mongo user document;
  the tenant schema has no roles column, and back-office access is a control
  `admin_users` row matched by e-mail. If your production Mongo has no
  `admin_users` collection, seed the first account with
  `mise run admin-api-seed` after the import.
- **Foreign keys.** D1 enforces `votes.question_id -> questions(id)` even though
  the question usually lives in another tenant database (the schema declares the
  reference unconditionally). The vote block at the end of each tenant file
  defers that check and discards the outstanding violation
  (`PRAGMA defer_foreign_keys = on/off`), which is the only way D1 allows a row
  that references a parent outside the database. All other references are
  validated against the source and inserted parent-first. Import `users` before
  votes: with `--only votes` into empty databases the vote's `user_id` would be
  deferred/discarded too. See `.agents/docs/api/d1-migration.md` and the schema
  owner for a permanent fix.
- **Categories need known tenants.** They fan out to the tenants known from the
  source users, `--tenant-ids`, or (with `--apply`) the existing registry. A
  category import with none of those has nowhere to go and is skipped with a
  warning. `categories.label` is unique in D1 but was not in Mongo, so a second
  document with the same label is skipped and reported rather than replacing the
  first copy.
- **Counters are not recomputed.** If Mongo counters were stale, D1 gets the
  stale values. Recalculate in place if needed.
- **Feed ownership is a placement decision.** Mongo had no creator column; the
  first entity (author) or first `users` id is used so the item is reachable by
  the Worker's fan-out. Duplicate placement is avoided on purpose.
- **The source is read into memory.** The tool loads one collection at a time but
  keeps it to validate references; use `--only` (and repeated runs) for very
  large collections. Re-runs are idempotent (`INSERT OR REPLACE`).
- **`--apply` is sequential.** It makes one API call per batch and creates
  databases one after another, which keeps rate limiting predictable but means a
  large tenant count takes a while. A failed run can simply be repeated.
- **Order.** Control registry after tenant databases in `--apply`; in dump mode
  apply `control.sql` after the tenant files if you want the registry to point at
  databases that exist. SQL files are safe to re-apply.

## Verify afterwards

```bash
# registry and admins
wrangler d1 execute elek-<env>-control --remote \
  --command "SELECT COUNT(*) FROM tenants; SELECT email, roles, is_active FROM admin_users"

# one tenant
wrangler d1 execute elek-<env>-u-<tenantKey> --remote \
  --command "SELECT (SELECT COUNT(*) FROM users), (SELECT COUNT(*) FROM identities), \
                    (SELECT COUNT(*) FROM questions), (SELECT COUNT(*) FROM votes), \
                    (SELECT COUNT(*) FROM categories), (SELECT COUNT(*) FROM chats)"
```

Compare those counts with `out/report.json` (`collections` and `tenants[].counts`).
Log in with a migrated e-mail identity on a reset password, check a question and
a vote in the clients, and re-run the import once to confirm it is idempotent.
The test suite also applies the generated SQL to the real schemas with
`node:sqlite`; `npm test` must stay green.

## Tests

`npm test` (`node --test`) runs `test/migrate.test.mjs` against
`test/fixtures/` — offline NDJSON/JSON-array exports — and asserts the generated
SQL for:

- a user row plus the control `tenants` registry row and the identity,
- a question in its creator's database (moderation fields) and its `choices` rows,
- a vote in the voter's database (with the deferred foreign key),
- the category fan-out into both tenant files,
- a chat with two participants plus its messages in the creator's database,
- a blocked user in the blocker's database,
- an admin user/session in the control database and the password-reset list,
- missing-reference warnings, dry-run, `--only`, tenant-id validation and the
  `--apply` credential checks.

The last test builds the real D1 schemas in `node:sqlite` and executes the
generated files, so a column rename in `migrations/d1/*.sql` fails the suite.
