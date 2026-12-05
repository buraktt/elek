/**
 * Comments on questions and comments, ported from pkg/data/comment.go.
 *
 * Comments live in the shared data database. A page of a parent's comments is one
 * query, newest first.
 */
import { ksuid, nowMillis, type Env } from "../core.ts";
import { exec, queryAll, queryOne, type Param, type Row } from "../d1.ts";
import { commentFromRow, type Comment } from "../rows.ts";
import { parentTable } from "./reactions.ts";

/** The columns of a comment row. */
export const COMMENT_COLUMNS =
  "id, type, parent_id, text, choice_id, created_by, name, profile_image, likes, dislikes, comments, created_at";

/**
 * Comment page size. The Go handler defaulted `limit` to 10, but both mobile
 * clients treat a page smaller than 20 as the end of the list, so the Worker
 * serves 20 when the request has no limit (the Go handler still honoured an
 * explicit `limit`).
 */
export const COMMENT_PAGE_SIZE = 20;

/** A comment by id. */
export async function findComment(env: Env, id: string): Promise<Comment | null> {
  const row = await queryOne<Row>(env, `SELECT ${COMMENT_COLUMNS} FROM comments WHERE id = ? LIMIT 1`, [id]);
  return row === null ? null : commentFromRow(row);
}

/**
 * One page of the comments on a parent, newest first. `before` is a comment id;
 * ksuids are time ordered, so `id < before` is the Go `_id < before` filter.
 */
export async function listCommentsForParent(
  env: Env,
  type: string,
  parentId: string,
  before: string | null,
  limit = COMMENT_PAGE_SIZE,
): Promise<Comment[]> {
  const pageSize = Math.max(1, Math.trunc(limit));
  const params: Param[] = [type, parentId];
  let sql = `SELECT ${COMMENT_COLUMNS} FROM comments WHERE type = ? AND parent_id = ?`;
  if (before !== null && before.length > 0) {
    params.push(before);
    sql += " AND id < ?";
  }
  sql += ` ORDER BY id DESC LIMIT ${pageSize}`;
  const rows = await queryAll<Row>(env, sql, params);
  return rows.map(commentFromRow);
}

export interface NewComment {
  type: string;
  parent: string;
  text: string;
  createdBy: string;
  choice: string;
  name: string;
  profileImage: string;
}

/** Insert a comment and answer it (model.Comment `BeforeCreate`). */
export async function createComment(env: Env, comment: NewComment): Promise<Comment> {
  const at = nowMillis();
  const id = ksuid();
  await exec(
    env,
    `INSERT INTO comments (${COMMENT_COLUMNS}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      comment.type,
      comment.parent,
      comment.text,
      comment.choice.length === 0 ? null : comment.choice,
      comment.createdBy,
      comment.name,
      comment.profileImage,
      0,
      0,
      0,
      at,
    ],
  );
  return {
    id,
    type: comment.type,
    parent: comment.parent,
    text: comment.text,
    ...(comment.choice.length === 0 ? {} : { choice: comment.choice }),
    createdBy: comment.createdBy,
    name: comment.name,
    profileImage: comment.profileImage,
    likes: 0,
    dislikes: 0,
    comments: 0,
    createdAt: new Date(at).toISOString(),
  };
}

/**
 * Bump the comment counter of the parent (question, comment or user) by one.
 * Answers false when the parent does not exist or its kind is unknown.
 */
export async function incrementCommentCount(env: Env, type: string, parentId: string): Promise<boolean> {
  const table = parentTable(type);
  if (table === null) {
    return false;
  }
  const changed = await exec(env, `UPDATE ${table} SET comments = comments + 1 WHERE id = ?`, [parentId]);
  return changed > 0;
}
