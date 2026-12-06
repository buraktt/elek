# mongo-to-d1

Import an old MongoDB database (or a directory of `mongoexport` output) into the
D1 layout the Workers read: the shared data database `elek-<env>-data` (binding
`DATA_DB`) and the control database `elek-<env>-control` (binding `CONTROL_DB`)
with the admin accounts.

The tool is self-contained Node ESM. Its only dependency is `mongodb`
(Apache-2.0) as a **devDependency**, imported lazily and only for
`--mongo-uri`; `--input` (dump) mode works without it and without a network.
Nothing here runs in a Worker.

- Target schema: every [`../d1/NNNN_data*.sql`](../d1/) and
  [`NNNN_control*.sql`](../d1/) file, applied in numeric order; `0001` files are
  the base schemas.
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
```

The task changes into `migrations/mongo-to-d1` before running, so paths passed
to `--input` and `--out` are relative to that directory. Use absolute paths if
you run the task from elsewhere.

## Dump mode (offline)

`mongoexport` one file per collection, then import the directory:

```bash
mongoexport --uri "$MONGO_URI" --collection users      --out dumps/elek/users.json
mongoexport --uri "$MONGO_URI" --collection identities --out dumps/elek/identities.json
# ... one file per collection listed in the mapping below

cd migrations/mongo-to-d1
node index.mjs --input ../../dumps/elek --out out --dry-run
node index.mjs --input ../../dumps/elek --out out
```

Each `<collection>.json` may be NDJSON (the `mongoexport` default) or a JSON
array. Extended JSON (`$oid`, `$date`, `$numberLong`, ...) is understood.

The output directory gets:

| File | Content |
| --- | --- |
| `data.sql` | every product row, in dependency order, for `elek-<env>-data` |
| `control.sql` | `admin_users` and `admin_sessions`, for `elek-<env>-control` |
| `users-needing-password-reset.txt` | admin e-mails whose bcrypt hash cannot be used |
| `report.json` | counts per collection and database, warnings, password resets |

Apply the files with wrangler (the header of each file prints the exact command):

```bash
wrangler d1 execute elek-dev-data    --remote --file out/data.sql
wrangler d1 execute elek-dev-control --remote --file out/control.sql
```

Both databases must exist and have every data/control migration applied first.

## Apply mode (D1 HTTP API)

```bash
export CLOUDFLARE_ACCOUNT_ID=...
export CLOUDFLARE_API_TOKEN=...        # D1 Edit permission
node index.mjs --mongo-uri "$MONGO_URI" --mongo-db elek --apply --env prod
```

`--apply` looks up `elek-<env>-data` and `elek-<env>-control` through the API,
writes the product rows, then the admin rows, in batches. It does not create
databases and does not apply schema: both must already exist. It fails before
any network call when the credentials are missing. Re-running is safe because
every statement is `INSERT OR REPLACE`.

`--apply` writes `out/users-needing-password-reset.txt` and `out/report.json`
(`--out`, default `out`); it does not write SQL files.

## Other flags

| Flag | Meaning |
| --- | --- |
| `--only users,identities,...` | import a subset of collections |
| `--dry-run` | print rows per collection, write nothing |
| `--env dev\|staging\|prod` | database naming, default `dev` |
| `--mongo-db <name>` | Mongo database name, default `$DB_NAME`, then `$MONGO_DB`, then `elek` |
| `--out <dir>` | dump/report directory, default `out` |

`--only` does not pull in dependencies. Importing `identities`, `refresh_tokens`,
`votes`, `device_tokens` or `messages` on their own works only when the parent
rows (`users`, `questions`, `chats`) already exist in `elek-<env>-data`; the tool
prints a note and still writes the rows. A vote whose question is not part of the
run gets its foreign-key check deferred (see Caveats).

## Mapping: which row lands where

Every product row goes to `elek-<env>-data`. Ownership is a `user_id` column (or
the equivalent owner column), not a database placement.

| Mongo collection | D1 table | Owner column | Field notes |
| --- | --- | --- | --- |
| `users` | `users` | `id` | |
| `identities` | `identities` | `user_id` (from `identity.user`) | `data` → JSON; password copied as-is |
| `refresh_tokens` | `refresh_tokens` | `user_id` | `id` becomes `sha256(old _id)` (when `_id` is the old 64-hex token) because the Worker looks the row up by the hash of the presented token |
| `questions` | `questions` + `question_moderation` | `created_by` | `choices` → one `choices` row each (`position` = array index; a choice without `_id` is skipped with a warning); `approvedAt`/`approvedBy`; `sentence`; `targetLabel` → `questions.target_label`; `moderationLabels`, `isTransferModerated`, `transferModeratedAt`/`By` → `question_moderation`. The two label fields are different concepts and are never merged |
| `votes` | `votes` | `user_id` | unique `(user_id, question_id)` |
| `categories` | `categories` | none (shared) | one row per label; ids and counters kept |
| `reactions` | `reactions` | `user_id` | |
| `comments` | `comments` | `created_by` | |
| `chats` | `chats` | `participants[0].userId` (creator) | `participants` → JSON with `userId` + `lastViewedAt` only; display fields are hydrated by the Worker |
| `messages` | `messages` | sender | `replyTo` → `reply_to` |
| `followings` | `followings` | `user_id` | `parent` → `parent_id` |
| `blocked_users` | `blocked_users` | `user_id` (blocker) | |
| `badges` | `badges` | `user_id` | `meta` → JSON; `expiresAt` → `expires_at` |
| `device_tokens` | `device_tokens` | `user_id` | one row per token (unique `token`); a duplicate token is skipped |
| `feed` (or `feed_items`) | `feed_items` | first id of `entities` (else `users`) that is a user | the Worker only reads this table |
| `images` | `images` | `created_by` | rows only, the S3 objects are not copied |
| `admin_users` | `admin_users` (control) | none | password replaced with an unusable hash |
| `admin_sessions` (or legacy `sessions`) | `admin_sessions` (control) | `admin_user_id` | `userId`/`adminUserId` → `admin_user_id` |

Ids are kept unchanged (the app's ids); only refresh-token ids are hashed for the
reason above. Denormalized counters (`votes`, `skips`, `likes`, `dislikes`,
`comments`, `questions`) are copied as-is. Dates become unix milliseconds,
booleans 0/1, arrays/objects JSON text.

A document whose owner or parent is missing from the source is skipped and
counted in `report.json`.

## Caveats an operator must know

- **Passwords.** The old bcrypt hashes in `identities` (and the admin accounts)
  do not verify in a Worker: WebCrypto cannot compute bcrypt. Identity rows keep
  the old hash, so those users must reset their password. `admin_users` rows get
  `bcrypt-migrated$<sha256>` and their e-mails are listed in
  `users-needing-password-reset.txt`; reseed them with
  `mise run admin-api-seed` (PBKDF2-SHA256).
- **Vectors.** Question embeddings live in Vectorize (the admin's question
  similarity reads that index), not in Mongo. This tool imports no vectors and
  invents none. User similarity needs none: `workers/api` computes it from the
  imported `votes` rows.
- **Admin sessions are inert.** The new Worker signs the `session` cookie with
  `SESSION_SECRET`; imported rows have no signed cookie, so admins sign in again
  after the import.
- **Admin accounts come from the `admin_users` collection.** Back-office access
  is a control `admin_users` row matched by e-mail. If your production Mongo has
  no `admin_users` collection, seed the first account with
  `mise run admin-api-seed` after the import.
- **Foreign keys.** D1 enforces `votes.question_id -> questions(id)`, and the
  question may be outside this run. The vote block at the end of `data.sql` is
  wrapped in `PRAGMA defer_foreign_keys = on/off`, which defers that check and
  discards the outstanding violation. All other references are validated against
  the source and inserted parent-first. Import `users` before votes.
- **Categories are shared.** `categories.label` is unique in D1 but was not in
  Mongo, so a second document with the same label is skipped and reported rather
  than replacing the first.
- **Counters are not recomputed.** If Mongo counters were stale, D1 gets the
  stale values. Recalculate in place if needed.
- **Feed ownership is a placement decision.** Mongo had no creator column; the
  first entity (author) or first `users` id is used so the item is reachable by
  the Worker.
- **The source is read into memory.** The tool loads one collection at a time but
  keeps it to validate references; use `--only` (and repeated runs) for very
  large collections.
- **`--apply` is sequential.** It makes one API call per batch, so a large import
  takes a while. A failed run can simply be repeated.
- **Order.** Apply `data.sql` and `control.sql` only after both schemas exist.

## Verify afterwards

```bash
wrangler d1 execute elek-<env>-control --remote \
  --command "SELECT email, roles, is_active FROM admin_users"

wrangler d1 execute elek-<env>-data --remote \
  --command "SELECT (SELECT COUNT(*) FROM users), (SELECT COUNT(*) FROM identities), \
                    (SELECT COUNT(*) FROM questions), (SELECT COUNT(*) FROM votes), \
                    (SELECT COUNT(*) FROM categories), (SELECT COUNT(*) FROM chats)"
```

Compare those counts with `out/report.json` (`collections` and the `data` and
`control` counts). Log in with a migrated e-mail identity after a password reset,
check a question and a vote in the clients, and re-run the import once to confirm
it is idempotent.

Legacy data from the old layout is merged into
`elek-<env>-data` by `scripts/merge-tenants.mjs`, not by this tool.

The test suite also applies the generated SQL to the real schemas with
`node:sqlite`; `npm test` must stay green.

## Tests

`npm test` (`node --test`) runs `test/migrate.test.mjs` against
`test/fixtures/`, offline NDJSON/JSON-array exports, and asserts the generated
SQL for:

- a user row and its identity in `data.sql`,
- a question and its `choices` rows,
- a vote with and without the deferred foreign key,
- categories written once,
- a chat with two participants plus its messages,
- a blocked user,
- an admin user/session in `control.sql` and the password-reset list,
- missing-reference warnings, dry-run, `--only`, removed flags and the `--apply`
  credential checks.

The last test applies `data.sql` and `control.sql` to the real schemas in
`node:sqlite`, so a column rename in `migrations/d1/*.sql` fails the suite.
