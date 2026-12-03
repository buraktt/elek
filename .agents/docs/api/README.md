# API

[Back to the docs map](../index.md).

The API is the Cloudflare Worker in `workers/api`. It serves the mobile clients
on `api.<zone>`; start here for API work.

- Entry point, CORS and route registration: `workers/api/src/index.ts`.
- Routes per domain: `workers/api/src/routes/`.
- Shared primitives (bindings, `ApiError`, ksuid, base64): `workers/api/src/core.ts`;
  request/response helpers: `workers/api/src/http.ts`; bearer tokens:
  `workers/api/src/auth.ts`.
- Data layer: `workers/api/src/d1.ts` (control binding plus the tenant D1 HTTP
  client) and `workers/api/src/rows.ts`; the tenant schema is generated into
  `workers/api/src/schema.ts` from `migrations/d1/0001_tenant.sql`. Layout and
  table rules: [`d1-migration.md`](d1-migration.md).
- Vectorize, embeddings, S3 presigning, email and push clients:
  `workers/api/src/services.ts`.
- HTTP collection and local requests: `bruno/`.
- Repository-wide rules: `AGENTS.md` at the root.

Commands: `mise run api-dev`, `api-test`, `api-deploy`; tests are described in
[`../testing.md`](../testing.md). Deploy is `wrangler deploy` of this Worker
(see [`../releases.md`](../releases.md)); the data resources (D1 databases and
schemas, Vectorize indexes, DNS, secrets) belong to `infra/` — see
[`../infrastructure.md`](../infrastructure.md).

## Endpoints (47, the Go API's route table)

| Module | Method | Path |
| --- | --- | --- |
| `routes/auth.ts` | POST | `/user/register` |
| `routes/auth.ts` | POST | `/user/loginWithEmail` |
| `routes/auth.ts` | POST | `/user/loginWithGoogle` |
| `routes/auth.ts` | POST | `/user/loginWithApple` |
| `routes/auth.ts` | POST | `/user/refreshAccessToken` |
| `routes/badges.ts` | GET | `/badge/{userID}` |
| `routes/blocked-users.ts` | POST | `/user/block` |
| `routes/blocked-users.ts` | POST | `/user/unblock` |
| `routes/blocked-users.ts` | GET | `/user/blocked_users` |
| `routes/categories.ts` | POST | `/category/create` |
| `routes/categories.ts` | GET | `/category/listCategories` |
| `routes/chats.ts` | POST | `/chat/create` |
| `routes/chats.ts` | GET | `/chats` |
| `routes/chats.ts` | GET | `/chat/{chatId}` |
| `routes/chats.ts` | GET | `/chat/{id}/messages` |
| `routes/chats.ts` | POST | `/chat/{id}/messages/create` |
| `routes/chats.ts` | POST | `/chat/{id}/view` |
| `routes/comments.ts` | POST | `/comment/create` |
| `routes/comments.ts` | GET | `/comment/{type}/{parent}` |
| `routes/devices.ts` | GET | `/device/list` |
| `routes/devices.ts` | POST | `/device/register` |
| `routes/devices.ts` | POST | `/device/unregister` |
| `routes/feeds.ts` | GET | `/feed/list` |
| `routes/feeds.ts` | GET | `/feed/count` |
| `routes/followings.ts` | POST | `/following/follow` |
| `routes/followings.ts` | POST | `/following/unfollow` |
| `routes/followings.ts` | GET | `/following/{type}/list` |
| `routes/questions.ts` | GET | `/question/getLastQuestion` |
| `routes/questions.ts` | GET | `/question/getNextQuestion` |
| `routes/questions.ts` | GET | `/question/{questionId}/forVote` |
| `routes/questions.ts` | GET | `/question/{questionId}` |
| `routes/reactions.ts` | POST | `/reaction/create` |
| `routes/reactions.ts` | POST | `/reaction/remove/{reactionId}` |
| `routes/users.ts` | GET | `/user/me` |
| `routes/users.ts` | POST | `/user/updateCategories` |
| `routes/users.ts` | POST | `/user/updateInfo` |
| `routes/users.ts` | POST | `/user/updateCommunicationSettings` |
| `routes/users.ts` | POST | `/user/uploadImage` |
| `routes/users.ts` | POST | `/user/finalizeUploadImage` |
| `routes/users.ts` | POST | `/user/removeProfileImage` |
| `routes/users.ts` | GET | `/user/similar` |
| `routes/users.ts` | GET | `/user/{id}` |
| `routes/users.ts` | DELETE | `/user/deleteAccount` |
| `routes/votes.ts` | POST | `/vote/saveVote` |
| `routes/votes.ts` | GET | `/vote/getMyVotes` |
| `routes/votes.ts` | GET | `/vote/{choiceId}/voters` |
| `routes/votes.ts` | GET | `/user/{id}/similarity` |

47 routes. Public: the five `/user` auth endpoints (`register`, `loginWithEmail`, `loginWithGoogle`, `loginWithApple`, `refreshAccessToken`) and `GET /health`; everything else needs a bearer access token.
