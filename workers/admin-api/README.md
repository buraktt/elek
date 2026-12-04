# Admin API Worker

The JSON API behind `admin.<zone>/api/*`. It is a **separate Worker** from the
admin SPA (`admin/`, static assets only), so the UI keeps calling relative
`/api/...` paths on the same origin and the `session` cookie stays first-party.

Ported from the TanStack Start server routes in `admin/src/routes/api/**` and
`admin/src/server/**`, with MongoDB and Qdrant replaced by D1 (one database per
user) and Vectorize. Zero runtime npm dependencies: the router, D1 clients,
PBKDF2 and HMAC helpers are built on WebCrypto and `fetch`.

- Contract: [`AGENTS.md`](../../AGENTS.md),
  [`.agents/docs/infrastructure.md`](../../.agents/docs/infrastructure.md),
  [`migrations/d1/0001_control.sql`](../../migrations/d1/0001_control.sql),
  [`migrations/d1/0001_tenant.sql`](../../migrations/d1/0001_tenant.sql) and
  [`0002_tenant_choices.sql`](../../migrations/d1/0002_tenant_choices.sql),
  [`migrations/d1/README.md`](../../migrations/d1/README.md).
- Owner of routes and bindings: the `wrangler.jsonc` of this Worker; `infra/`
  (OpenTofu) owns only the databases, indexes, DNS and secrets.

## Layout

| File | Purpose |
| --- | --- |
| `src/index.ts` | Worker entry, builds the router |
| `src/router.ts` | method + path pattern router (`:param` captures), `dispatch` |
| `src/http.ts` | JSON/error responses, body and filter helpers |
| `src/d1.ts` | control DB (`CONTROL_DB` binding) and tenant DBs (D1 HTTP API) |
| `src/registry.ts` | `tenants` lookups with a per-isolate TTL cache |
| `src/fanout.ts` | fan-out over all tenants, first-hit lookups |
| `src/pagination.ts` | page/pageSize defaults, `sort({ _id: -1 })` ordering |
| `src/rows.ts` | column → JSON conversions (0/1, unix ms, JSON text) |
| `src/auth.ts` | PBKDF2-SHA256 hashing, `admin_users` queries |
| `src/session.ts` | signed `session` cookie, `admin_sessions` rows |
| `src/require-auth.ts` | public paths, session guard |
| `src/account.ts` | `/api/login`, `/api/logout`, `/api/change-password` |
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
| `src/embeddings.ts` | question embedding through `EMBEDDINGS_URL` |
| `src/vectorize.ts` | Vectorize v2 query client |

## Endpoints

Same paths and JSON shapes as the old admin server. "Body" is the JSON request
body; `page` defaults to 1 and `pageSize` to 20 (capped at 1000).

| Method | Path | Body / query | Response |
| --- | --- | --- | --- |
| POST | `/api/login` | `{email,password}` | `{success,user}` + `set-cookie: session` |
| POST | `/api/logout` | – | `{success:true}` + cleared cookie |
| POST | `/api/change-password` | `{currentPassword,newPassword}` | `{success:true}` |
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
  (`pbkdf2-sha256$ITER$SALT_B64$HASH_B64`, PBKDF2-SHA256 with 210 000
  iterations, WebCrypto, constant-time comparison). Bcrypt hashes from the old
  Mongo `identities` collection cannot be verified; seed the account again.
- Login checks `is_active`, requires the `admin` role, and creates a row in
  `admin_sessions` (control database) with a 24 hour expiry. The cookie is
  `<sessionId>.<hmac-sha256>` signed with `SESSION_SECRET`, `HttpOnly`,
  `SameSite=Strict`, `Path=/`, `Max-Age=86400`, and `Secure` everywhere except
  `localhost`/`127.0.0.1`.
- Validation slides the expiry forward by another 24 hours on every request,
  like the old Mongo session.
- Every route except `POST /api/login` and `POST /api/logout` requires the
  session and answers `401 {"error":"Unauthorized"}` otherwise; `dispatch`
  validates the cookie once per request and hands the user to the handler.
- `POST /api/change-password` answers `400` (not `401`) for a wrong current
  password so the SPA can show the message instead of dropping the session.
- `admin_sessions.tenant_key` is written as an empty string: an admin session is
  control-plane only.

## Fan-out and pagination

Database-per-user: every user owns one D1 database, and `tenants` in the control
database maps `tenant_key` → database id, name and Vectorize namespace. Only the
control database is bound (`CONTROL_DB`); tenant databases are reached over the
D1 HTTP API with `CLOUDFLARE_ACCOUNT_ID` + the `CLOUDFLARE_D1_API_TOKEN` secret.
No code path guesses a tenant database id: `src/registry.ts` reads `tenants`
with a 60 s per-isolate cache, and `src/d1.ts` substitutes the id.

- **Lists** (`users`, `questions`, `votes`, `chats`, `followings`,
  `device-tokens`, `refresh-tokens`, `identities`, `statistics`) query every
  tenant in parallel, merge the rows, then sort/filter/paginate **in memory**
  exactly like the single MongoDB collection did:
  `sort({_id:-1})` for users, questions, categories, followings, device tokens
  and refresh tokens (ids are ksuids, so descending id = newest first);
  `createdAt` descending for votes and identities; `updatedAt` descending for
  chats. `_id` is the tie-break, `page`/`pageSize` are applied after the merge,
  and `total`/`totalPages` describe the merged result.
- **Single resources** resolve the owning tenant by trying each tenant until a
  row matches, then answer `404` when none does.
- **Writes** go to the owning tenant. Categories are the exception: they were
  shared by every user before the split, so create/update/delete fan out to
  every tenant database. Reads fold those copies back together by category id,
  summing `questions`/`votes`/`skips` (the old counters were global) and keeping
  the earliest `createdAt`, so the category list and the category picker never
  show a category once per tenant.
- A failing tenant database is logged and skipped so one broken database does
  not take the admin down; if **all** tenants fail, the first error is rethrown
  so the request still answers `500` instead of an empty list.

## Column mapping

`migrations/d1/0001_tenant.sql` stores snake_case columns, booleans as `0/1`,
timestamps as unix **milliseconds** and arrays/maps as JSON text. Responses keep
the old shapes: `_id` instead of `id`, `isActive`/`isProfileImageSafe` booleans,
`createdAt`/`updatedAt` ISO strings, `choices`/`categories`/`participants` as
arrays (`choices` come from the `choices` table, the rest from JSON text).

Places where the tenant schema has no equivalent column, and what this Worker
does instead:

| Old MongoDB field | Tenant column | Behaviour |
| --- | --- | --- |
| `users.roles` | – | roles come from the control-plane `admin_users` row whose email matches the user's `email` identity; `[]` when there is none |
| `users.votes`, `users.skips` | – | reported as `0` |
| `questions.isTransferModerated` | `approved_at IS NOT NULL` | a question is unmoderated while `approved_at IS NULL` |
| `questions.transferModeratedAt` | `approved_at` | ISO in, milliseconds stored |
| `questions.transferModeratedBy` | `approved_by` | |
| `questions.moderationLabels` | `target_label` | JSON array; `json:"-"` in the Go model, so it never reaches product clients |
| `votes.category` | `questions.category` | derived from the question the vote points at |
| `followings.updatedAt` | – | no such column; updates keep `created_at` |

Question choices live in the `choices` table (`id`, `question_id`, `text`,
`votes`, `label`, `position`) and are returned as `_id`. `PUT /api/question/<id>`
with `choices` makes the rows equal to the list: it upserts each choice in order
and deletes the others; a choice without an id gets a new one. The request body
accepts `_id` **or** `id`.

## Question similarity

`GET /api/questions/similar/<questionId>`:

1. resolves the question and builds the same prompt the embedding script used:
   `Question: <text>\nChoices: <comma separated>\nCategory: <id>`;
2. embeds it through `EMBEDDINGS_URL` + `/api/embeddings`
   (`EMBEDDINGS_MODEL`, default `bge-m3:latest`, 1024 dimensions);
3. queries the Vectorize index `VECTORIZE_QUESTIONS_INDEX`
   (`elek-<env>-questions`, 1024 dimensions, cosine) in the target question's
   tenant namespace;
4. keeps matches with `score >= 0.7` (the old Qdrant threshold), drops the
   question itself, and enriches the top 20 from D1 with text, choices, category
   and moderation labels.

Response shape is unchanged: `[{ id, score, payload: { questionId, text,
choices, category, moderationLabels } }]`.

Caveats:

- Qdrant kept one point per question and searched by the stored vector. There is
  no stored-vector lookup here, so the question **text is embedded again on
  every request**. Similarity is therefore identical only if `EMBEDDINGS_URL`
  serves the same model the index was built with; a different model makes the
  scores meaningless.
- Vectorize matches are keyed by vector id; the question id comes from the
  vector `metadata.questionId`. Vectors without that metadata, or without a
  matching `questions` row, are skipped.
- Only the target question's tenant namespace is searched, which is correct for
  database-per-user but means cross-tenant similarity is not reported.

## Configuration

`wrangler.jsonc`:

| Name | Kind | Purpose |
| --- | --- | --- |
| `name` | – | `elek-dev-admin-api`, prod section `elek-prod-admin-api` |
| `main` | – | `src/index.ts` |
| `compatibility_date` | – | `2025-11-01` |
| `CONTROL_DB` | D1 binding | control database `elek-<env>-control` (placeholder `database_id`) |
| `CLOUDFLARE_ACCOUNT_ID` | var | D1 REST + Vectorize calls (placeholder) |
| `VECTORIZE_QUESTIONS_INDEX` | var | `elek-dev-questions` / `elek-prod-questions` |
| `observability.enabled` | – | `true` |

Secrets (never committed; declared in `infra/variables.tf` and uploaded by
`tofu apply`):

| Secret | Purpose |
| --- | --- |
| `SESSION_SECRET` | HMAC-SHA256 key that signs the `session` cookie |
| `CLOUDFLARE_D1_API_TOKEN` | D1 Read + D1 Write token for the tenant databases and Vectorize |

Optional vars/secrets: `EMBEDDINGS_URL` (Ollama base URL, required only for
`/api/questions/similar`), `EMBEDDINGS_MODEL`, `ENVIRONMENT`.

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

npx wrangler secret put SESSION_SECRET
npx wrangler secret put CLOUDFLARE_D1_API_TOKEN
npx wrangler deploy                 # elek-dev-admin-api
npx wrangler deploy --env prod      # elek-prod-admin-api
```

`mise run admin-api-deploy` wraps the deploy task. Apply
`migrations/d1/0001_control.sql` to the control database before the first
deploy; the tenant schema is applied per tenant by
`mise run infra-tenant-add <userId>`.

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
`--name`, `--roles` and `--database` override the defaults.

Old bcrypt hashes from the Mongo `identities` collection are not portable; every
admin has to be seeded again.

## Local development

```bash
npm run dev            # wrangler dev, http://localhost:8787
```

`wrangler dev` (local mode) has no `CLOUDFLARE_ACCOUNT_ID`/token that can reach
the real tenant databases: the D1 HTTP API needs a real account token, and local
workerd D1 only simulates the `CONTROL_DB` binding. For a working admin use

```bash
npx wrangler dev --remote
```

with `CLOUDFLARE_ACCOUNT_ID` set and `CLOUDFLARE_D1_API_TOKEN`,
`SESSION_SECRET`, `EMBEDDINGS_URL` in `.dev.vars` (gitignored) or passed as
secrets. The unit tests (`npm test`) do not touch D1, workers, or the network.
