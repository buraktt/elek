/**
 * Comment routes, ported from cmd/api/handler/comment/*.go, pkg/service/comment.go
 * and pkg/data/comment.go.
 *
 * | method | path                       | answer                                  |
 * | ------ | -------------------------- | --------------------------------------- |
 * | POST   | /comment/create            | 201 model.Comment                       |
 * | GET    | /comment/{type}/{parent}   | []model.Comment, `null` when there is none |
 *
 * Storage: a comment is written to the database of the user who wrote it
 * (`created_by`), while the parent it hangs off (a question, another comment, a
 * user) can belong to anybody. `GET /comment/{type}/{parent}` is therefore a
 * fan-out over every tenant database; the author's display data is a second
 * cross-tenant read per page (`data/users-read.ts`). Both costs are documented in
 * `data/comments.ts`.
 *
 * Deviations from the Go API, all documented where they happen:
 * - bluemonday's `UGCPolicy` sanitizer has no dependency-free equivalent, so the
 *   text is stored as sent. The clients render plain text, not HTML.
 * - the Go service created a "comment" feed item in a goroutine; there is no
 *   event pipeline in the Worker (see data/feeds.ts), so the feed is not written.
 * - the Go list dropped comments whose author had no user row (`$unwind` was an
 *   inner join). A deleted account must not erase a conversation, so such a
 *   comment is kept without `name`/`profileImage`.
 * - rate limiting and Sentry have no Worker equivalent and are not replaced.
 */
import { ApiError } from "../core.ts";
import { tenantDatabaseOf } from "../d1.ts";
import { json, type Ctx, type Router } from "../http.ts";
import type { Comment } from "../rows.ts";
import { publicObjectUrl } from "../services.ts";
import { readUser, readUsers } from "../data/users-read.ts";
import { findVote } from "../data/votes.ts";
import {
  COMMENT_PAGE_SIZE,
  createComment,
  incrementCommentCount,
  listCommentsForParent,
} from "../data/comments.ts";
import { requestBody } from "./auth.ts";
import { visibleProfileImage } from "./users.ts";

/** pkg/model/comment.go `QuestionType`, the one type with a vote requirement. */
const QUESTION_TYPE = "question";

/** The comment body of the Go model, with the author's image as a public URL. */
export function commentResponse(comment: Comment, profileImage: string): Record<string, unknown> {
  const { profileImage: _stored, ...rest } = comment;
  return profileImage.length === 0 ? rest : { ...rest, profileImage };
}

/**
 * POST /comment/create {type, parent, text}
 *
 * Go `CommentService.Create`: a question comment requires the author's vote on
 * that question *with a choice*; the service answered the error "user has not
 * voted on this question", which the handler turned into 500
 * INTERNAL_SERVER_ERROR with that message. The comment is then stored with the
 * choice it was written from, the parent's `comments` counter is incremented and
 * the stored comment is answered with 201.
 *
 * The vote row lives in the voter's own database (data/votes.ts), so the check is
 * local to the caller's tenant — as is the comment write.
 */
async function create(ctx: Ctx): Promise<Response> {
  const body = await requestBody<{ type?: unknown; parent?: unknown; text?: unknown }>(ctx);
  const commentType = typeof body.type === "string" ? body.type : "";
  const parent = typeof body.parent === "string" ? body.parent : "";
  const text = typeof body.text === "string" ? body.text : "";

  if (ctx.userId.length === 0) {
    throw new ApiError(401, "Unauthorized", { code: "UNAUTHORIZED" });
  }
  const databaseId = await tenantDatabaseOf(ctx.env, ctx.userId);

  let choice = "";
  if (commentType === QUESTION_TYPE) {
    const vote = await findVote(ctx.env, databaseId, ctx.userId, parent);
    if (vote === null || (vote.choice ?? "").length === 0) {
      throw new ApiError(500, "user has not voted on this question");
    }
    choice = vote.choice ?? "";
  }

  // The Go service copied the author's name and image onto the comment after the
  // insert; the tenant schema has the columns, so they are stored with it.
  const author = await readUser(ctx.env, ctx.userId);
  const storedImage = author?.profileImage ?? "";
  const comment = await createComment(ctx.env, databaseId, {
    type: commentType,
    parent,
    text,
    createdBy: ctx.userId,
    choice,
    name: author?.name ?? "",
    profileImage: storedImage,
  });

  try {
    await incrementCommentCount(ctx.env, commentType, parent);
  } catch {
    // The Go service logged a failed counter update and answered the comment.
  }

  return json(commentResponse(comment, storedImage.length === 0 ? "" : publicObjectUrl(ctx.env, storedImage)), 201);
}

/**
 * GET /comment/{type}/{parent}?before=&limit=
 *
 * Go `CommentHandler.List`: `limit` defaults to 10 (`strconv.Atoi` of the query
 * value, 0 means the default; a negative value is clamped to 1, which the Go
 * `$limit` refused), `before` is a comment id and walks backwards. For
 * `type=question` the caller must have voted on the question with a choice,
 * otherwise 403 NOT_VOTED "User has not voted for this question" — the vote rows
 * are in the caller's database, so the check is one local query.
 *
 * The list keeps the Go paging: newest first, `before` exclusive, `limit` rows.
 * The author's `name` and `profileImage` are joined from their own database, with
 * the pkg/util/database.go image rule (own image always, somebody else's only when
 * it was flagged safe).
 */
async function list(ctx: Ctx): Promise<Response> {
  const commentType = ctx.params.type ?? "";
  const parent = ctx.params.parent ?? "";
  const before = ctx.query.get("before");
  const requested = Number.parseInt(ctx.query.get("limit") ?? "", 10);
  const limit = Number.isFinite(requested) && requested !== 0 ? Math.max(1, requested) : COMMENT_PAGE_SIZE;

  if (ctx.userId.length === 0) {
    throw new ApiError(401, "Unauthorized", { code: "UNAUTHORIZED" });
  }
  const databaseId = await tenantDatabaseOf(ctx.env, ctx.userId);

  if (commentType === QUESTION_TYPE) {
    const vote = await findVote(ctx.env, databaseId, ctx.userId, parent);
    if (vote === null || (vote.choice ?? "").length === 0) {
      throw new ApiError(403, "User has not voted for this question", { code: "NOT_VOTED" });
    }
  }

  const comments = await listCommentsForParent(
    ctx.env,
    commentType,
    parent,
    before !== null && before.length > 0 ? before : null,
    limit,
  );
  if (comments.length === 0) {
    // The Go aggregation answered a nil slice, which marshals to `null`.
    return json(null);
  }

  // One cross-tenant read per distinct author (registry lookup + 1 query each).
  const authors = await readUsers(
    ctx.env,
    comments.map((comment) => comment.createdBy),
  );
  const response = comments.map((comment) => {
    const author = authors.get(comment.createdBy);
    if (author === undefined) {
      // Kept with the display data stored on the row: the Go inner join dropped
      // the comment instead, and its stored image path has no safety flag here.
      return commentResponse(comment, "");
    }
    return commentResponse(
      { ...comment, name: author.name },
      visibleProfileImage(author, ctx.userId, ctx.env),
    );
  });
  return json(response);
}

export function registerComments(router: Router): void {
  router.post("/comment/create", create);
  router.get("/comment/{type}/{parent}", list);
}
