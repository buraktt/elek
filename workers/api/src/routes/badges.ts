/**
 * Badge route, ported from cmd/api/handler/badge/*.go, pkg/service/badge.go and
 * pkg/data/badge.go.
 *
 * | method | path                | answer                                        |
 * | ------ | ------------------- | --------------------------------------------- |
 * | GET    | /badge/{userID}     | []model.UserBadgeResponse, `null` when there is none |
 *
 * The rows live in the user's own database, so this is one registry lookup and one
 * query — no fan-out. The answer is the Go `model.UserBadgeResponse` list
 * (`{badge, meta?, expiresAt?}`), not the stored rows: the Go repository decoded
 * the documents straight into that struct, so `id`, `user` and `createdAt` never
 * reached the client (see data/badges.ts).
 *
 * Deviations from the Go API, documented where they happen:
 * - the Go handler read `r.PathValue("userId")` while the route declared
 *   `{userID}`. `net/http`'s wildcard lookup is case sensitive, so the Go code
 *   always queried the badges of the empty id and answered `null`. This port uses
 *   the id from the path (the same fix routes/votes.ts documents for
 *   `/user/{id}/similarity`), which is what the clients expect.
 * - the service cached the list in Redis and Mongo reaped expired badges with a
 *   TTL index; a Worker has neither, so every request reads the table and an
 *   expired row is answered with its `expiresAt` for the client to judge.
 * - rate limiting and Sentry have no Worker equivalent and are not replaced.
 */
import { json, type Ctx, type Router } from "../http.ts";
import { badgesOf } from "../data/badges.ts";

/**
 * GET /badge/{userID} — the badges of a user.
 *
 * Go `BadgeHandler.GetByUser`: 500 INTERNAL_SERVER_ERROR with the error message
 * when either the read or the marshalling failed, otherwise the list. A user
 * without badges answered `null` (the repository's nil slice).
 */
async function getByUser(ctx: Ctx): Promise<Response> {
  const userId = ctx.params.userID ?? "";
  const badges = await badgesOf(ctx.env, userId);
  if (badges.length === 0) {
    return json(null);
  }
  return json(badges);
}

export function registerBadges(router: Router): void {
  router.get("/badge/{userID}", getByUser);
}
