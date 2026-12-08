# Admin API Worker

The JSON API behind `admin.<zone>/api/*`. It is a **separate Worker** from the
admin SPA (`admin/`, static assets only), so the UI keeps calling relative
`/api/...` paths on the same origin and the `session` cookie stays first-party.

Ported from the TanStack Start server routes in `admin/src/routes/api/**` and
`admin/src/server/**`, with MongoDB replaced by D1 (one shared data
database per environment); question similarity runs on Vectorize. Zero runtime npm dependencies: the
router, PBKDF2 and HMAC helpers are built on WebCrypto and `fetch`.

- Contract: [`AGENTS.md`](../../AGENTS.md),
  [`.agents/docs/infrastructure.md`](../../.agents/docs/infrastructure.md),
  [`migrations/d1/0001_control.sql`](../../migrations/d1/0001_control.sql),
  [`migrations/d1/0001_data.sql`](../../migrations/d1/0001_data.sql),
  [`migrations/d1/README.md`](../../migrations/d1/README.md).
- Owner of routes and bindings: the `wrangler.jsonc` of this Worker; `infra/`
  (OpenTofu) owns only the databases, indexes, DNS and secrets.

## Layout

| File | Purpose |
| --- | --- |
| `src/index.ts` | Worker entry, builds the router |
| `src/router.ts` | method + path pattern router (`:param` captures), `dispatch` |
| `src/http.ts` | JSON/error responses, body and filter helpers |
| `src/d1.ts` | data DB (`DATA_DB` binding) and control DB (`CONTROL_DB` binding) query helpers |
| `src/pagination.ts` | page/pageSize defaults, `LIMIT`/`OFFSET` helpers, page envelope |
| `src/rows.ts` | column → JSON conversions (0/1, unix ms, JSON text) |
| `src/auth.ts` | PBKDF2-SHA256 hashing, `admin_users` + `admin_user_permissions` queries |
| `src/session.ts` | signed `session` cookie, `admin_sessions` rows |
| `src/require-auth.ts` | public paths, session guard, `withPermission` guard |
| `src/permissions.ts` | permission catalog, role bundles, effective-permission resolution |
| `src/account.ts` | `/api/login`, `/api/logout`, `/api/me`, `/api/change-password` |
| `src/admin-users.ts` | back-office accounts: list/create/update/delete, password reset, guards |
| `src/users.ts` | users, user search, roles, user identities |
| `src/questions.ts` | questions, moderation, categories list, similarity |
| `src/categories.ts` | categories CRUD |
| `src/votes.ts` | votes list |
| `src/chats.ts` | chats list, chat + messages |
| `src/followings.ts` | followings list/detail/update/delete |
| `src/device-tokens.ts` | device tokens list/detail/update/delete, platforms |
| `src/refresh-tokens.ts` | refresh tokens list/detail/delete |
| `src/identities.ts` | identities list/create/providers/detail |
| `src/statistics.ts` | dashboard counters |
| `src/vectorize.ts` | Vectorize query: stored vector and similar questions |

## Endpoints

Same paths and JSON shapes as the old admin server. "Body" is the JSON request
body; `page` defaults to 1 and `pageSize` to 20 (capped at 1000).

| Method | Path | Body / query | Response |
| --- | --- | --- | --- |
| POST | `/api/login` | `{email,password}` | `{success,user}` + `set-cookie: session` |
| POST | `/api/logout` | – | `{success:true}` + cleared cookie |
| GET | `/api/me` | – | `{user}` with the current roles and permissions |
| POST | `/api/change-password` | `{currentPassword,newPassword}` | `{success:true}` |
| GET | `/api/permissions` | – | `{permissions,roles}` catalog (any signed-in admin) |
| GET | `/api/admin-users?page=&pageSize=&search=&role=&isActive=` | – | `{adminUsers,total,page,pageSize,totalPages}` |
| POST | `/api/admin-users` | `{email,name,password,roles,grants}` | created account (201) |
| GET/PUT/DELETE | `/api/admin-users/<id>` | `{email,name,roles,grants,isActive}` on PUT | account / `{success:true}` |
| POST | `/api/admin-users/<id>/password` | `{password}` | `{success:true}`, ends the target's sessions |
| POST | `/api/users` | `{page,pageSize,filters{search,isActive,role}}` | `{users,total,page,pageSize,totalPages}` |
| GET | `/api/users/search?q=&limit=` | – | `[{_id,name}]` |
| GET | `/api/users/roles` | – | `string[]` |
| GET | `/api/user/<id>` | – | user detail |
| PUT | `/api/user/<id>` | `{name,birthdate,isActive,isProfileImageSafe}` | user detail |
| GET | `/api/user/<id>/identities` | – | identity array |
| POST | `/api/questions` | `{page,pageSize,filters{search,category,isActive,createdBy}}` | `{questions,total,page,pageSize,totalPages}` |
| GET | `/api/questions/unmoderated` | – | question + `moderationLabels`, 404 when none |
| GET | `/api/questions/unmoderated-count` | – | `{count}` |
| GET | `/api/questions/categories` | – | `string[]` of labels |
| GET | `/api/questions/similar/<questionId>` | – | `[{id,score,payload}]` |
| GET | `/api/question/<questionId>` | – | question detail |
| PUT | `/api/question/<questionId>` | `{text,choices,category,isActive,votes,skips,likes,dislikes}` | question detail |
| DELETE | `/api/question/<questionId>` | – | `{success:true}` |
| PUT | `/api/question/<questionId>/moderate` | `{isTransferModerated,moderationLabels,transferModeratedAt,transferModeratedBy}` | question detail |
| POST | `/api/random-question` | – | question detail |
| POST | `/api/categories` | list: `{page,pageSize,filters}`; create: `{_id,label,…}` | list response / created category (201) |
| GET | `/api/category/<categoryId>` | – | category detail |
| PUT | `/api/category/<categoryId>` | `{label,questions,votes,skips,isActive}` | category detail |
| DELETE | `/api/category/<categoryId>` | – | `{success:true}` |
| POST | `/api/votes` | `{page,pageSize,filters{search,user,question,category}}` | `{votes,total,page,pageSize,totalPages}` |
| POST | `/api/chats` | `{page,pageSize,filters{search,participants,messageSearch}}` | `{chats,total,page,pageSize,totalPages}` |
| GET | `/api/chat/<chatId>?limit=&offset=` | – | chat + `messages` |
| POST | `/api/followings` | `{page,pageSize,filters{search,type,user}}` | `{followings,total,page,pageSize,totalPages}` |
| GET/PUT/DELETE | `/api/following/<id>` | `{user,type,parent}` on PUT | following / `{success:true}` |
| POST | `/api/device-tokens` | `{page,pageSize,filters{search,platform,user}}` | `{deviceTokens,total,page,pageSize,totalPages}` |
| GET | `/api/device-tokens/platforms` | – | `string[]` |
| GET/PUT/DELETE | `/api/device-token/<id>` | `{platform,token}` on PUT | device token / `{success:true}` |
| POST | `/api/refresh-tokens` | `{page,pageSize,filters{user,userAgent}}` | `{refreshTokens,total,page,pageSize,totalPages}` |
| GET/DELETE | `/api/refresh-token/<id>` | – | refresh token / `{success:true}` |
| GET | `/api/identities?page=&pageSize=&search=&provider=&user=` | – | `{identities,total,totalPages,page,pageSize}` |
| POST | `/api/identities/create` | `{provider,identity,user,data}` | created identity (201) |
| GET | `/api/identities/providers` | – | `string[]` |
| GET/PUT/DELETE | `/api/identity/<id>` | `{provider,identity,user,data}` on PUT | identity / `{success:true}` |
| GET | `/api/statistics` | – | `{activeUsers,activeQuestions,usersCreatedLastWeek}` |

Unknown paths answer `404 {"error":"Not found"}`, a known path with the wrong
method `405`, a thrown handler error `500 {"error":"…"}` (the old routes
behaved the same way).

## Auth model

- Admin accounts live in the control database table `admin_users`
  (`pbkdf2-sha256$ITER$SALT_B64$HASH_B64`, PBKDF2-SHA256 with 100 000
  iterations, WebCrypto, constant-time comparison). Bcrypt hashes from the old
  Mongo `identities` collection cannot be verified; seed the account again.
- Login checks `is_active` and requires at least one permission, then creates a
  row in `admin_sessions` (control database) with a 24 hour expiry. The cookie is
  `<sessionId>.<hmac-sha256>` signed with `SESSION_SECRET`, `HttpOnly`,
  `SameSite=Strict`, `Path=/`, `Max-Age=86400`, and `Secure` everywhere except
  `localhost`/`127.0.0.1`.
- Validation slides the expiry forward by another 24 hours on every request,
  like the old Mongo session.
- Every route except `POST /api/login` and `POST /api/logout` requires the
  session and answers `401 {"error":"Unauthorized"}` otherwise; `dispatch`
  validates the cookie once per request and hands the user to the handler.
- Every route also needs a permission and answers `403
  {"error":"Missing permission: <key>"}` without it; see "Permissions" below.
- `POST /api/change-password` answers `400` (not `401`) for a wrong current
  password so the SPA can show the message instead of dropping the session.

## Permissions

`src/permissions.ts` is the one source of truth. A permission is
`<resource>.<action>`; a role is a bundle of permissions; an admin account holds
one or more roles (`admin_users.roles`, JSON array) plus optional single grants
(`admin_user_permissions`, one row per permission). The effective permissions of
an account are the union, in catalog order, resolved on **every** request, so a
role or grant change applies to an open session without a new login.

| Role | Grants |
| --- | --- |
| `admin` | every permission (only role with `users.delete`) |
| `moderator` | every `.read` except `admin-users.read`, plus `users.write`, `identities.write`, `questions.write`, `questions.moderate`, `categories.write`, `followings.write`, `device-tokens.write`, `refresh-tokens.delete` |
| `viewer` | the `.read` permissions except `admin-users.read` |

The `admin` role takes its permissions from the catalog at runtime, so a new
permission is granted to administrators without editing a role.

Route guards use `withPermission(key, handler)` (`src/require-auth.ts`):

| Permission | Routes |
| --- | --- |
| `users.read` | `POST /api/users`, `/api/users/search`, `/api/users/roles`, `GET /api/user/<id>`, `GET /api/user/<id>/identities` |
| `users.write` | `PUT /api/user/<id>` |
| `users.delete` | `DELETE /api/user/<id>` (the user and every row the user owns; no bucket or Apple cleanup) |
| `identities.read` | `GET /api/identities`, `/api/identities/providers`, `GET /api/identity/<id>`, `GET /api/user/<id>/identities` |
| `identities.write` | `POST /api/identities/create`, `PUT`/`DELETE /api/identity/<id>` |
| `questions.read` | `POST /api/questions`, `/api/questions/unmoderated`, `/api/questions/unmoderated-count`, `/api/questions/categories`, `/api/questions/similar/<id>`, `POST /api/random-question`, `GET /api/question/<id>` |
| `questions.write` | `PUT`/`DELETE /api/question/<id>` |
| `questions.moderate` | `PUT /api/question/<id>/moderate` |
| `categories.read` | `GET /api/category/<id>` |
| `categories.write` | `POST /api/categories`, `PUT`/`DELETE /api/category/<id>` |
| `votes.read` | `POST /api/votes` |
| `chats.read` | `POST /api/chats`, `GET /api/chat/<id>` |
| `followings.read` | `POST /api/followings`, `GET /api/following/<id>` |
| `followings.write` | `PUT`/`DELETE /api/following/<id>` |
| `device-tokens.read` | `POST /api/device-tokens`, `/api/device-tokens/platforms`, `GET /api/device-token/<id>` |
| `device-tokens.write` | `PUT`/`DELETE /api/device-token/<id>` |
| `refresh-tokens.read` | `POST /api/refresh-tokens`, `GET /api/refresh-token/<id>` |
| `refresh-tokens.delete` | `DELETE /api/refresh-token/<id>` |
| `statistics.read` | `GET /api/statistics` |
| `admin-users.read` | `GET /api/admin-users`, `GET /api/admin-users/<id>` |
| `admin-users.write` | `POST /api/admin-users`, `PUT`/`DELETE /api/admin-users/<id>`, `POST /api/admin-users/<id>/password` |

`GET /api/permissions` is readable by every signed-in admin: it is static
metadata, and the SPA needs it to label roles and render the permission matrix.

Guards on the account endpoints keep the back office administrable:

- an admin cannot change their **own** roles, grants or active flag (name and
  email stay editable), so nobody locks themselves out; another admin can;
- the last active account holding `admin-users.write` cannot be deactivated,
  stripped of that permission or deleted (`409`);
- a password reset through the endpoint (`POST /api/admin-users/<id>/password`)
  and a deactivation end the account's sessions; an admin changes their own
  password through `POST /api/change-password`, with the current one;
- deleting an account removes its sessions and its grants.

## Pagination

All data lives in the one shared data database (`DATA_DB`). Every list is a
single SQL statement: filters in `WHERE`, ordering in `ORDER BY`, paging with
`LIMIT`/`OFFSET`, and a `COUNT(*)` for `total`/`totalPages`.

- `sort({_id:-1})` for users, questions, categories, followings, device tokens
  and refresh tokens (ids are ksuids, so descending id = newest first);
  `createdAt` descending for votes and identities; `updatedAt` descending for
  chats. `id` is the tie-break.
- **Single resources** are one `WHERE id = ?` query; `404` when none matches.
- Categories are unique by label in the data database, so the category list
  and picker show each category once.

## Column mapping

`migrations/d1/NNNN_data*.sql` stores snake_case columns, booleans as `0/1`,
timestamps as unix **milliseconds** and arrays/maps as JSON text. Responses keep
the old shapes: `_id` instead of `id`, `isActive`/`isProfileImageSafe` booleans,
`createdAt`/`updatedAt` ISO strings, `choices`/`categories`/`participants` as
arrays (`choices` come from the `choices` table, the rest from JSON text).

Places where the data schema has no equivalent column, and what this Worker
does instead:

| Old MongoDB field | Column | Behaviour |
| --- | --- | --- |
| `users.roles` | – | roles come from the control-plane `admin_users` row whose email matches the user's `email` identity; `[]` when there is none |
| `users.votes`, `users.skips` | `votes` rows | derived: the user's vote rows with and without a choice, which is the same count the Go vote repository maintained |
| `questions.isTransferModerated` | `question_moderation.transfer_moderated` | a question is unmoderated while no row is marked `1` |
| `questions.transferModeratedAt` | `question_moderation.transfer_moderated_at` | ISO in, milliseconds stored |
| `questions.transferModeratedBy` | `question_moderation.transfer_moderated_by` | |
| `questions.moderationLabels` | `question_moderation.moderation_labels` | JSON array; unrelated to `questions.target_label` |
| `questions.targetLabel` | `questions.target_label` | the single product label that restricts who receives the question; not shown in the SPA |
| `votes.category` | `questions.category` | derived from the question the vote points at |
| `followings.updatedAt` | – | no such column; updates keep `created_at` |

Question choices live in the `choices` table (`id`, `question_id`, `text`,
`votes`, `label`, `position`) and are returned as `_id`. `PUT /api/question/<id>`
with `choices` makes the rows equal to the list: it upserts each choice in order
and deletes the others; a choice without an id gets a new one. The request body
accepts `_id` **or** `id`.

## Question similarity

`GET /api/questions/similar/<questionId>`:

1. reads the stored vector of the question from the Vectorize index
   `elek-<env>-questions` (`getByIds`);
2. queries the index with that vector (top 21, no metadata), drops the question
   itself and keeps the matches with score ≥ 0.7, at most 20 (Vectorize has no
   score threshold parameter);
3. enriches the matches from D1 with text, choices, category and moderation
   labels.

Response shape: `[{ id, score, payload: { questionId, text, choices, category,
moderationLabels } }]`; `id` is the question id.

Notes:

- The index follows D1. `PUT /api/question/<id>` with `text` or `choices` embeds
  the question (`text`, then the choices joined by `, `, via OpenRouter
  `baai/bge-m3`) and upserts its vector; `DELETE /api/question/<id>` removes it.
  The vector is written after the D1 write: if embedding or the index fails, the
  answer is a 500 that says so, the D1 change stays, and saving again repeats the
  index write. A request that sends neither field (flags, counters, category)
  embeds nothing.
- This Worker cannot create questions; whatever does (the question generator)
  must upsert the vector itself, with the question id as vector id, or the
  question has no similar questions.
- A question without a vector, or without a matching `questions` row in D1, is
  skipped in the results.
- These are the only vectors of the stack. The API Worker's similar users
  (`GET /user/similar`) is an exact SQL query over `votes` and stores none.

## Configuration

`wrangler.jsonc`:

| Name | Kind | Purpose |
| --- | --- | --- |
| `name` | – | `elek-dev-admin-api`, prod section `elek-prod-admin-api` |
| `main` | – | `src/index.ts` |
| `compatibility_date` | – | `2025-11-01` |
| `CONTROL_DB` | D1 binding | control database `elek-<env>-control` (placeholder `database_id`) |
| `DATA_DB` | D1 binding | data database `elek-<env>-data` (placeholder `database_id`) |
| `VECTORIZE_QUESTIONS` | Vectorize binding | index `elek-<env>-questions` (1024 dimensions, cosine), vector id = question id |
| `observability.enabled` | – | `true` |

Secrets (never committed; declared in `infra/variables.tf` and uploaded by
`tofu apply`):

| Secret | Purpose |
| --- | --- |
| `SESSION_SECRET` | HMAC-SHA256 key that signs the `session` cookie |
| `OPENROUTER_API_KEY` | OpenRouter key for question embeddings (`baai/bge-m3`); while unset, saving a question's text or choices fails after the D1 write |

Optional var: `ENVIRONMENT`.

`admin.<zone>/api/*` → `elek-<env>-admin-api` is a more specific route than
`admin.<zone>/*` (the SPA), which is why the two deployments share an origin
without CORS. The route is declared in `wrangler.jsonc` and created by
`wrangler deploy`, **not** by OpenTofu (`infra/`); it is documented here and in a
comment in `wrangler.jsonc`.

## Deploy

```bash
# from workers/admin-api
npm install
npx tsc --noEmit          # typecheck (strict)
npm test                  # node --test, pure helpers, no packages needed

# secrets are bound from the account Secrets Store (ELEK_<ENV>_<NAME>) and set in
# Cloudflare by the operator (see infra/README.md, "Worker secrets")
npx wrangler deploy                 # elek-dev-admin-api
npx wrangler deploy --env prod      # elek-prod-admin-api
```

`mise run admin-api-deploy` wraps the deploy task. Apply every
`migrations/d1/NNNN_control*.sql` to the control database and every
`NNNN_data*.sql` to the data database, in numeric order, before the first deploy.

## Seed an admin

Admin accounts are not product users, so they are created once per environment:

```bash
node scripts/seed-admin.mjs --email admin@example.com --password 'a long password' --remote
# or: ADMIN_EMAIL=... ADMIN_PASSWORD=... node scripts/seed-admin.mjs --remote
```

The script hashes with `node:crypto` WebCrypto in the Worker's format and runs
`npx wrangler d1 execute <control-db> --command "INSERT … ON CONFLICT(email) DO UPDATE"`.
Defaults: database `elek-dev-control`, local mode (pass `--remote` for the
deployed database). Re-running it for an existing email resets the password.
`--name`, `--roles` (comma separated, default `admin`) and `--database` override
the defaults. Once one `admin` account exists, create further accounts from the
SPA (`/admin-users`), which also assigns roles and extra permissions.

Old bcrypt hashes from the Mongo `identities` collection are not portable; every
admin has to be seeded again.

## Local development

```bash
npm run dev            # wrangler dev, http://localhost:8787
```

Local workerd D1 simulates the `CONTROL_DB` and `DATA_DB` bindings. Vectorize has
no local simulator: `VECTORIZE_QUESTIONS` in the `local` section points at the
deployed `elek-dev-questions` index, so similar questions need Cloudflare
credentials (`wrangler login`). The unit tests (`npm test`) run the handlers against
in-memory SQLite databases (`node:sqlite`) with the real migrations applied and
never touch Vectorize or the network.
