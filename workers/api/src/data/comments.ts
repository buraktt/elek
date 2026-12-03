/**
 * Comments, ported from pkg/data/comment.go and pkg/service/comment.go.
 *
 * A comment row lives in the database of the user who wrote it (`created_by`),
 * but the list is read by *parent* (a question, a comment or a user profile that
 * may belong to somebody else). There is no shared collection any more, so a
 * list of the comments of a question is a fan-out over every tenant database —
 * see `listCommentsForParent`. The parent's `comments` counter is moved in the
 * parent's own database (`incrementCommentCount`).
 *
 * The Go repository joined the author with `$lookup` + `$unwind` inside one Mongo
 * database. Here the author is a cross-tenant read (`data/users-read.ts`), which
 * the route does; this module only reads and writes rows.
 *
 * Deviations from the Go code, documented where they happen:
 * - bluemonday's UGC sanitizer has no dependency-free equivalent, so the text is
 *   stored as the client sent it (the clients render plain text, not HTML);
 * - the Go service created a "comment" feed item in a goroutine. There is no
 *   event pipeline in the Worker (see data/feeds.ts), so no feed item is written;
 * - the Go list dropped a comment whose author no longer existed (the `$unwind`
 *   was an inner join). This port keeps the comment and leaves the display data
 *   out, so a deleted account does not erase the conversation.
 */
import { ksuid, nowMillis, type Env } from "../core.ts";
import { exec, fanout, fanoutFirst, queryAll, queryOne, type Row } from "../d1.ts";
import { commentFromRow, type Comment } from "../rows.ts";
import { parentLocation } from "./reactions.ts";

/** The columns of a comment row; `likes`/`dislikes` are moved by the reaction routes. */
export const COMMENT_COLUMNS =
  "id, type, parent_id, text, choice_id, created_by, name, profile_image, " +
  "likes, dislikes, comments, created_at";

/** The page size the Go handler answered when no `limit` was sent. */
export const COMMENT_PAGE_SIZE = 10;

/** One comment row of one database. */
export async function commentIn(env: Env, databaseId: string, id: string): Promise<Comment | null> {
  if (id.length === 0) {
    return null;
  }
  const row = await queryOne<Row>(env, databaseId, `SELECT ${COMMENT_COLUMNS} FROM comments WHERE id = ? LIMIT 1`, [
    id,
  ]);
  return row === null ? null : commentFromRow(row);
}

/**
 * Find a comment by id, wherever its author's database is.
 *
 * Cost: `fanoutFirst` asks every tenant database once (the registry lookup is
 * cached for a minute in `d1.ts`). Used by the feed for at most one comment per
 * item.
 */
export async function findComment(
  env: Env,
  id: string,
): Promise<{ databaseId: string; comment: Comment } | null> {
  if (id.length === 0) {
    return null;
  }
  return fanoutFirst<{ databaseId: string; comment: Comment }>(env, async (databaseId) => {
    const comment = await commentIn(env, databaseId, id);
    return comment === null ? null : { databaseId, comment };
  });
}

/**
 * The comments of one parent, newest first (pkg/data/comment.go `List`).
 *
 * The Go aggregation matched (type, parent), filtered `_id < before`, sorted
 * `_id` descending and limited. The rows are now spread over the authors'
 * databases, so every tenant is asked for the same page; the pages are merged
 * and cut back to `limit` in the same id order (a ksuid is time ordered, so this
 * is "newest first" — within one second the order is random, exactly like the Go
 * `_id` sort). Cost: one query per tenant database, which is why the `before`
 * cursor stays in SQL instead of being applied after the merge.
 */
export async function listCommentsForParent(
  env: Env,
  commentType: string,
  parentId: string,
  before: string | null,
  limit: number,
): Promise<Comment[]> {
  const pageSize = Math.max(1, Math.trunc(limit));
  const params: Array<string | number> = [commentType, parentId];
  if (before !== null && before.length > 0) {
    params.push(before);
  }
  const rows = await fanout<Row>(env, (databaseId) =>
    queryAll<Row>(
      env,
      databaseId,
      `SELECT ${COMMENT_COLUMNS} FROM comments WHERE type = ? AND parent_id = ?` +
        (before !== null && before.length > 0 ? " AND id < ?" : "") +
        ` ORDER BY id DESC LIMIT ${pageSize}`,
      params,
    ),
  );
  const comments = rows.map(commentFromRow);
  comments.sort((left, right) => (left.id < right.id ? 1 : left.id > right.id ? -1 : 0));
  return comments.slice(0, pageSize);
}

export interface NewComment {
  type: string;
  parent: string;
  text: string;
  createdBy: string;
  /** The choice the author voted for, set only for a question comment. */
  choice?: string;
  name?: string;
  /** The author's stored image *path*, not the public URL. */
  profileImage?: string;
}

/** Insert the comment row into its author's database and answer it (model.Comment). */
export async function createComment(env: Env, databaseId: string, comment: NewComment): Promise<Comment> {
  const row: Comment = {
    id: ksuid(),
    type: comment.type,
    parent: comment.parent,
    text: comment.text,
    ...(comment.choice === undefined || comment.choice.length === 0 ? {} : { choice: comment.choice }),
    createdBy: comment.createdBy,
    ...(comment.name === undefined || comment.name.length === 0 ? {} : { name: comment.name }),
    likes: 0,
    dislikes: 0,
    comments: 0,
    createdAt: new Date(nowMillis()).toISOString(),
  };
  await exec(
    env,
    databaseId,
    "INSERT INTO comments (id, type, parent_id, text, choice_id, created_by, name, profile_image, " +
      "likes, dislikes, comments, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [
      row.id,
      row.type,
      row.parent,
      row.text,
      row.choice ?? null,
      row.createdBy,
      row.name ?? "",
      comment.profileImage === undefined || comment.profileImage.length === 0 ? null : comment.profileImage,
      row.likes,
      row.dislikes,
      row.comments,
      nowMillis(),
    ],
  );
  return row;
}

/**
 * pkg/data/comment.go `IncrementCommentCount`: one more comment on a user, a
 * question or another comment.
 *
 * The parent may live in any tenant database, so it is located first
 * (`parentLocation`, the lookup the reaction routes share); an unknown type
 * moves no counter, exactly like the Go `switch`. SQLite has no `$inc` through
 * the D1 HTTP API, so the counter is read and written back — two writers can
 * lose one increment, the same caveat as `adjustQuestionCounters`.
 */
export async function incrementCommentCount(env: Env, commentType: string, parentId: string): Promise<boolean> {
  const location = await parentLocation(env, commentType, parentId);
  if (location === null) {
    return false;
  }
  const row = await queryOne<Row>(
    env,
    location.databaseId,
    `SELECT comments FROM ${location.table} WHERE id = ? LIMIT 1`,
    [parentId],
  );
  if (row === null) {
    return false;
  }
  await exec(env, location.databaseId, `UPDATE ${location.table} SET comments = ? WHERE id = ?`, [
    Number(row.comments ?? 0) + 1,
    parentId,
  ]);
  return true;
}
