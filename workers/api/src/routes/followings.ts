/**
 * Following routes, ported from cmd/api/handler/following/*.go,
 * pkg/service/following.go and pkg/data/following.go.
 *
 * | method | path                      | answer                                        |
 * | ------ | ------------------------- | --------------------------------------------- |
 * | POST   | /following/follow         | 204, no body                                  |
 * | POST   | /following/unfollow       | 204, no body                                  |
 * | GET    | /following/{type}/list    | []model.FollowedUser / []model.FollowedQuestion, `null` when empty |
 *
 * Storage: the following row belongs to the follower, so the *rows* of a list are
 * one query in the caller's own database. What it points at is not: a followed
 * user or question lives in its own owner's database, so the response resolves
 * each parent cross-tenant — one registry lookup + one query per followed user
 * (`data/users-read.ts readUsers`) and one `fanoutFirst` over the tenants per
 * followed question (`data/questions.ts findQuestion`). For a page of 10 that is
 * the fan-out cost of this module.
 *
 * Deviations from the Go API, all documented where they happen:
 * - the Go service published a "following" feed item and dropped the Redis
 *   `user:{id}:followed_ids` cache in goroutines. There is no event pipeline (see
 *   data/feeds.ts) and no Redis, so neither happens; `follow` and `unfollow` only
 *   touch the table;
 * - the Go aggregation joined the parent (`$lookup` + `$unwind`, an inner join),
 *   so a followed user or question that no longer existed vanished from the list.
 *   This port skips it too;
 * - the Go `$concat` of `S3_PUBLIC_URL` and an empty image path produced a
 *   trailing-slash URL; `profileImage` is the empty string here, like
 *   routes/users.ts `visibleProfileImage`;
 * - rate limiting (Redis) and Sentry have no Worker equivalent.
 */
import { ApiError } from "../core.ts";
import { tenantDatabaseOf } from "../d1.ts";
import { json, type Ctx, type Router } from "../http.ts";
import { ageFromBirthdate } from "../rows.ts";
import { findQuestion } from "../data/questions.ts";
import { readUsers } from "../data/users-read.ts";
import {
  FOLLOWING_PAGE_SIZE,
  FOLLOWING_TYPE_QUESTION,
  FOLLOWING_TYPE_USER,
  follow,
  followingsOf,
  unfollow,
} from "../data/followings.ts";
import { requestBody } from "./auth.ts";
import { visibleProfileImage } from "./users.ts";

/**
 * POST /following/follow {type, parent}
 *
 * Go `FollowingHandler.Follow`: 400 INVALID_REQUEST_BODY for a broken body, 401
 * UNAUTHORIZED without a session, 500 FAILED_TO_FOLLOW "failed to follow" when the
 * insert fails (a second following of the same parent is unique per database and
 * therefore a failure), 204 without a body on success.
 */
async function followRoute(ctx: Ctx): Promise<Response> {
  const body = await requestBody<{ type?: unknown; parent?: unknown }>(ctx);
  const type = typeof body.type === "string" ? body.type : "";
  const parent = typeof body.parent === "string" ? body.parent : "";

  if (ctx.userId.length === 0) {
    throw new ApiError(401, "Unauthorized", { code: "UNAUTHORIZED" });
  }
  const databaseId = await tenantDatabaseOf(ctx.env, ctx.userId);
  try {
    await follow(ctx.env, databaseId, ctx.userId, parent, type);
  } catch {
    throw new ApiError(500, "failed to follow", { code: "FAILED_TO_FOLLOW" });
  }
  return new Response(null, { status: 204 });
}

/**
 * POST /following/unfollow {parent}
 *
 * Go `FollowingHandler.Unfollow`: the same codes as follow, and the service
 * deleted by user + parent (the type was read but never used).
 */
async function unfollowRoute(ctx: Ctx): Promise<Response> {
  const body = await requestBody<{ type?: unknown; parent?: unknown }>(ctx);
  const parent = typeof body.parent === "string" ? body.parent : "";

  if (ctx.userId.length === 0) {
    throw new ApiError(401, "Unauthorized", { code: "UNAUTHORIZED" });
  }
  const databaseId = await tenantDatabaseOf(ctx.env, ctx.userId);
  try {
    await unfollow(ctx.env, databaseId, ctx.userId, parent);
  } catch {
    throw new ApiError(500, "failed to unfollow", { code: "FAILED_TO_UNFOLLOW" });
  }
  return new Response(null, { status: 204 });
}

/**
 * GET /following/{type}/list?before=&after=
 *
 * Go `FollowingHandler.GetFollowed`: `after` wins over `before`, 10 rows per page.
 * `type=user` answers model.FollowedUser (`{id, userId, name, profileImage, age}`),
 * `type=question` answers model.FollowedQuestion (`{id, questionId, text}`) and
 * anything else is 400 INVALID_REQUEST_PARAM "invalid type".
 */
async function listRoute(ctx: Ctx): Promise<Response> {
  const type = ctx.params.type ?? "";
  if (type.length === 0) {
    throw new ApiError(400, "invalid type", { code: "INVALID_REQUEST_PARAM" });
  }

  let before = ctx.query.get("before");
  const after = ctx.query.get("after");
  if (after !== null && after.length > 0) {
    before = null;
  }
  const beforeCursor = before !== null && before.length > 0 ? before : null;
  const afterCursor = after !== null && after.length > 0 ? after : null;

  if (ctx.userId.length === 0) {
    throw new ApiError(401, "Unauthorized", { code: "UNAUTHORIZED" });
  }
  const databaseId = await tenantDatabaseOf(ctx.env, ctx.userId);

  if (type === FOLLOWING_TYPE_USER) {
    const followings = await followingsOf(
      ctx.env,
      databaseId,
      ctx.userId,
      type,
      beforeCursor,
      afterCursor,
      FOLLOWING_PAGE_SIZE,
    );
    if (followings.length === 0) {
      return json(null);
    }
    // One cross-tenant read per followed user.
    const users = await readUsers(
      ctx.env,
      followings.map((following) => following.parent),
    );
    const response: Array<Record<string, unknown>> = [];
    for (const following of followings) {
      const user = users.get(following.parent);
      if (user === undefined) {
        // The Go inner join dropped a following whose user was gone.
        continue;
      }
      response.push({
        id: following.id,
        userId: user.id,
        name: user.name,
        profileImage: visibleProfileImage(user, ctx.userId, ctx.env),
        age: ageFromBirthdate(user.birthdate),
      });
    }
    return json(response.length === 0 ? null : response);
  }

  if (type === FOLLOWING_TYPE_QUESTION) {
    const followings = await followingsOf(
      ctx.env,
      databaseId,
      ctx.userId,
      type,
      beforeCursor,
      afterCursor,
      FOLLOWING_PAGE_SIZE,
    );
    if (followings.length === 0) {
      return json(null);
    }
    // One fan-out over the tenants per followed question.
    const questions = await Promise.all(
      followings.map(async (following) => [following, await findQuestion(ctx.env, following.parent)] as const),
    );
    const response: Array<Record<string, unknown>> = [];
    for (const [following, owned] of questions) {
      if (owned === null) {
        continue;
      }
      response.push({
        id: following.id,
        questionId: owned.question.id,
        text: owned.question.text,
      });
    }
    return json(response.length === 0 ? null : response);
  }

  throw new ApiError(400, "invalid type", { code: "INVALID_REQUEST_PARAM" });
}

export function registerFollowings(router: Router): void {
  router.post("/following/follow", followRoute);
  router.post("/following/unfollow", unfollowRoute);
  router.get("/following/{type}/list", listRoute);
}
