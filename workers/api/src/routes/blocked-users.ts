/**
 * Blocked-user routes, ported from cmd/api/handler/blocked_user/*.go,
 * pkg/service/blocked_user.go and pkg/data/blocked_user.go.
 *
 * | method | path                  | answer                                              |
 * | ------ | --------------------- | --------------------------------------------------- |
 * | POST   | /user/block           | 200, no body                                        |
 * | POST   | /user/unblock         | 200, no body                                        |
 * | GET    | /user/blocked_users   | []model.BlockedUserWithUser, `null` when there is none |
 *
 * Storage: a block belongs to the blocker, so the rows are one query in the
 * caller's own database and only the blocked users' names are cross-tenant
 * (`data/users-read.ts readUsers`, one registry lookup + one query per blocked
 * user). The `isBlocked` helper exported by `data/blocked-users.ts` is what chat
 * creation uses to refuse a blocked pair.
 *
 * Routing: `GET /user/blocked_users` is registered next to `GET /user/{id}` from
 * routes/users.ts. `src/http.ts` ranks literal segments above `{param}`
 * placeholders (the Go ServeMux behaved the same way), so registration order does
 * not matter — the literal route wins.
 *
 * Deviations from the Go API, documented where they happen:
 * - the Go aggregation's `$unwind` on the blocked user was an inner join, so a
 *   block whose user row was gone disappeared from the list; this port skips it
 *   as well;
 * - the Go `$concat` of `S3_PUBLIC_URL` and an empty image path produced a
 *   trailing-slash URL; `profileImage` is the empty string here, like
 *   routes/users.ts `visibleProfileImage`;
 * - rate limiting (Redis) and Sentry have no Worker equivalent.
 */
import { ApiError } from "../core.ts";
import { tenantDatabaseOf } from "../d1.ts";
import { json, type Ctx, type Router } from "../http.ts";
import { ageFromBirthdate } from "../rows.ts";
import { readUsers } from "../data/users-read.ts";
import { BLOCKED_USER_PAGE_SIZE, block, blockedUsersOf, unblock } from "../data/blocked-users.ts";
import { emptyOk, requestBody } from "./auth.ts";
import { visibleProfileImage } from "./users.ts";

/**
 * POST /user/block {blockedUserId}
 *
 * Go `BlockedUserHandler.BlockUser`: 400 INVALID_REQUEST_BODY for a broken body,
 * 500 INTERNAL_SERVER_ERROR "user may be blocked before" when the insert fails
 * (the unique index on user + blocked user refuses a second block) and 200 without
 * a body on success.
 */
async function blockRoute(ctx: Ctx): Promise<Response> {
  const body = await requestBody<{ blockedUserId?: unknown }>(ctx);
  const blockedUserId = typeof body.blockedUserId === "string" ? body.blockedUserId : "";

  const databaseId = await tenantDatabaseOf(ctx.env, ctx.userId);
  try {
    await block(ctx.env, databaseId, ctx.userId, blockedUserId);
  } catch {
    throw new ApiError(500, "user may be blocked before", { code: "INTERNAL_SERVER_ERROR" });
  }
  return emptyOk();
}

/**
 * POST /user/unblock {blockedUserId}
 *
 * Go `BlockedUserHandler.RemoveBlock`: 400 INVALID_REQUEST_BODY for a broken body,
 * 500 INTERNAL_SERVER_ERROR with the repository's message on failure, 200 without
 * a body. A block the user does not have deletes nothing and still succeeds.
 */
async function unblockRoute(ctx: Ctx): Promise<Response> {
  const body = await requestBody<{ blockedUserId?: unknown }>(ctx);
  const blockedUserId = typeof body.blockedUserId === "string" ? body.blockedUserId : "";

  const databaseId = await tenantDatabaseOf(ctx.env, ctx.userId);
  try {
    await unblock(ctx.env, databaseId, ctx.userId, blockedUserId);
  } catch (error) {
    throw new ApiError(500, error instanceof Error ? error.message : "user could not be unblocked", {
      code: "INTERNAL_SERVER_ERROR",
    });
  }
  return emptyOk();
}

/**
 * GET /user/blocked_users?before=&after=
 *
 * Go `BlockedUserHandler.ListBlockedUsers`: `after` wins over `before`, 10 rows per
 * page, and the answer is model.BlockedUserWithUser
 * (`{id, blockedUserId, name, profileImage, age}`). The profile image follows
 * pkg/util/database.go `ProfileImage` for a viewer who is never the blocked user,
 * so it is the moderated one: only a safe image is served.
 */
async function listRoute(ctx: Ctx): Promise<Response> {
  let before = ctx.query.get("before");
  const after = ctx.query.get("after");
  if (after !== null && after.length > 0) {
    before = null;
  }

  const databaseId = await tenantDatabaseOf(ctx.env, ctx.userId);
  const blocked = await blockedUsersOf(
    ctx.env,
    databaseId,
    ctx.userId,
    before !== null && before.length > 0 ? before : null,
    after !== null && after.length > 0 ? after : null,
    BLOCKED_USER_PAGE_SIZE,
  );
  if (blocked.length === 0) {
    // Go marshalled the nil slice as `null`.
    return json(null);
  }

  // One cross-tenant read per blocked user.
  const users = await readUsers(
    ctx.env,
    blocked.map((row) => row.blockedUser),
  );
  const response: Array<Record<string, unknown>> = [];
  for (const row of blocked) {
    const user = users.get(row.blockedUser);
    if (user === undefined) {
      // The Go inner join dropped a block whose user was gone.
      continue;
    }
    response.push({
      id: row.id,
      blockedUserId: row.blockedUser,
      name: user.name,
      profileImage: visibleProfileImage(user, ctx.userId, ctx.env),
      age: ageFromBirthdate(user.birthdate),
    });
  }
  return json(response.length === 0 ? null : response);
}

export function registerBlockedUsers(router: Router): void {
  router.post("/user/block", blockRoute);
  router.post("/user/unblock", unblockRoute);
  router.get("/user/blocked_users", listRoute);
}
