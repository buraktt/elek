/**
 * Feed routes, ported from cmd/api/handler/feed/*.go, pkg/service/feed.go and
 * pkg/data/feed.go.
 *
 * | method | path                        | answer                                   |
 * | ------ | --------------------------- | ---------------------------------------- |
 * | GET    | /feed/list?before=&after=   | []model.FeedItemResponse, `null` when empty |
 * | GET    | /feed/count?after=          | `{"count": n}`                           |
 *
 * **Feed production.** In the Go API the items were written by an async consumer.
 * The Worker has no queue, so the route modules write them inline through
 * `publishFeedItem` (data/feeds.ts): `vote` (a new or changed answer),
 * `comment` (a comment on a question) and `following` (a followed user or
 * question). Every item lists the acting user in `entities`, so the actor sees
 * their own activity. `badge` items are not produced yet (badges are only granted
 * as the 24h vote restriction, which is not an achievement).
 *
 * The caller's feed is "items whose `entities` list me or somebody I follow": the
 * followings and the items are both read from the shared data database, and the
 * page is resolved in the Worker. Cost, paging semantics and the entity filter are
 * documented in data/feeds.ts.
 *
 * The rest of the Go pipeline is reproduced item by item:
 * - `users` are the item's user ids resolved to model.FeedUser
 *   (`{id, name, profileImage?, age}`), one read of the users table per page, with
 *   the pkg/util/database.go image rule;
 * - `data.question` is the question's text, `data.choice` the text of the choice a
 *   `vote` item refers to and `data.comment` the text of the comment a `comment`
 *   item refers to. A reference the Worker cannot resolve leaves the key out, as
 *   the Go `$let`/`$$REMOVE` projection did.
 *
 * Rate limiting (Redis) and Sentry have no Worker equivalent and are not replaced.
 */
import { ApiError } from "../core.ts";
import { json, type Ctx, type Router } from "../http.ts";
import { ageFromBirthdate, type FeedItem, type Question } from "../rows.ts";
import { readUsers } from "../data/users-read.ts";
import { findQuestion } from "../data/questions.ts";
import { findComment } from "../data/comments.ts";
import { followedIds } from "../data/followings.ts";
import { FEED_PAGE_SIZE, feedCountAfter, feedFor } from "../data/feeds.ts";
import { visibleProfileImage } from "./users.ts";

/** The text of the choice a `vote` feed item refers to ("" when it is not one of them). */
export function feedChoiceText(question: Question, choiceId: string): string {
  return question.choices.find((choice) => choice.id === choiceId)?.text ?? "";
}

/**
 * One model.FeedItemResponse: the users of the item, the shared `data` block and
 * the Go `omitempty` fields.
 *
 * Cost: the question and the comment of an item are each one query, at most one
 * per page item.
 */
async function feedItemResponse(ctx: Ctx, item: FeedItem): Promise<Record<string, unknown>> {
  const users = await readUsers(ctx.env, item.users);
  const projected: Array<Record<string, unknown>> = [];
  for (const userId of item.users) {
    const user = users.get(userId);
    if (user === undefined) {
      // The Go `$lookup` + `$unwind` dropped a user id nobody answers to.
      continue;
    }
    const image = visibleProfileImage(user, ctx.userId, ctx.env);
    projected.push({
      id: user.id,
      name: user.name,
      ...(image.length === 0 ? {} : { profileImage: image }),
      age: ageFromBirthdate(user.birthdate),
    });
  }

  const data: Record<string, unknown> = {};
  const questionId = item.question ?? "";
  if (questionId.length > 0) {
    const question = await findQuestion(ctx.env, questionId);
    if (question !== null) {
      data.question = question.text;
      if (item.type === "vote" && item.choice !== undefined) {
        const choiceText = feedChoiceText(question, item.choice);
        if (choiceText.length > 0) {
          data.choice = choiceText;
        }
      }
    }
  }
  const commentId = item.comment ?? "";
  if (commentId.length > 0) {
    const comment = await findComment(ctx.env, commentId);
    if (comment !== null) {
      data.comment = comment.text;
    }
  }

  const meta = item.meta;
  return {
    id: item.id,
    type: item.type,
    users: projected,
    ...(item.createdAt === undefined ? {} : { createdAt: item.createdAt }),
    ...(item.question === undefined ? {} : { question: item.question }),
    ...(item.choice === undefined ? {} : { choice: item.choice }),
    ...(item.comment === undefined ? {} : { comment: item.comment }),
    ...(Object.keys(data).length === 0 ? {} : { data }),
    ...(Object.keys(meta).length === 0 ? {} : { meta }),
  };
}

/**
 * GET /feed/list?before=&after=
 *
 * Go `FeedHandler.List`: `after` wins over `before`, 10 items per page, the caller
 * plus every id they follow as the `entities` filter. The Go handler answered 500
 * INTERNAL_SERVER_ERROR with the error message when the read failed.
 */
async function list(ctx: Ctx): Promise<Response> {
  if (ctx.userId.length === 0) {
    throw new ApiError(401, "Unauthorized", { code: "UNAUTHORIZED" });
  }
  let before = ctx.query.get("before");
  const after = ctx.query.get("after");
  if (after !== null && after.length > 0) {
    before = null;
  }

  // One query for the followings (the Go service cached this list in Redis).
  const follows = await followedIds(ctx.env, ctx.userId);
  const entities = [ctx.userId, ...follows];

  const items = await feedFor(
    ctx.env,
    entities,
    before !== null && before.length > 0 ? before : null,
    after !== null && after.length > 0 ? after : null,
    FEED_PAGE_SIZE,
  );
  if (items.length === 0) {
    // Go marshalled the nil slice as `null`.
    return json(null);
  }
  return json(await Promise.all(items.map((item) => feedItemResponse(ctx, item))));
}

/**
 * GET /feed/count?after=
 *
 * Go `FeedHandler.Count`: `after` is required (400 BAD_REQUEST "after parameter is
 * required") and the answer is `{"count": n}` — how many items of the caller's
 * entities are newer than that id, which is the "new items" badge of the app.
 */
async function count(ctx: Ctx): Promise<Response> {
  if (ctx.userId.length === 0) {
    throw new ApiError(401, "Unauthorized", { code: "UNAUTHORIZED" });
  }
  const after = ctx.query.get("after");
  if (after === null || after.length === 0) {
    throw new ApiError(400, "after parameter is required", { code: "BAD_REQUEST" });
  }

  const follows = await followedIds(ctx.env, ctx.userId);
  const total = await feedCountAfter(ctx.env, [ctx.userId, ...follows], after);
  return json({ count: total });
}

export function registerFeeds(router: Router): void {
  router.get("/feed/list", list);
  router.get("/feed/count", count);
}
