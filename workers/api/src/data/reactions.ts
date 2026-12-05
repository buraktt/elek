/**
 * Reactions (likes and dislikes) on users, questions and comments, ported from
 * pkg/data/reaction.go and pkg/service/reaction.go.
 *
 * Reactions and their parents live in the shared data database. A parent's
 * counters move by one SQL increment per change, not by a read-modify-write in
 * the Worker.
 */
import { ksuid, nowMillis, type Env } from "../core.ts";
import { exec, queryOne, type Row } from "../d1.ts";
import { reactionFromRow, type Reaction } from "../rows.ts";
import { adjustQuestionCounters, type QuestionCounterDelta } from "./questions.ts";

export const REACTION_LIKE = "like";

/** The likes and dislikes of a parent after an update. */
export interface ParentCounters {
  likes: number;
  dislikes: number;
}

/** The table that holds a parent of the given kind; null for an unknown kind. */
export function parentTable(type: string): "users" | "questions" | "comments" | null {
  switch (type) {
    case "user":
      return "users";
    case "question":
      return "questions";
    case "comment":
      return "comments";
    default:
      return null;
  }
}

const REACTION_COLUMNS = "id, user_id, type, parent_id, reaction, created_at";

/** The reaction the user left on a parent, if any. */
export async function reactionFor(env: Env, userId: string, parentId: string): Promise<Reaction | null> {
  const row = await queryOne<Row>(
    env,
    `SELECT ${REACTION_COLUMNS} FROM reactions WHERE user_id = ? AND parent_id = ? LIMIT 1`,
    [userId, parentId],
  );
  return row === null ? null : reactionFromRow(row);
}

/** A reaction by its id. */
export async function findReaction(env: Env, id: string): Promise<Reaction | null> {
  const row = await queryOne<Row>(env, `SELECT ${REACTION_COLUMNS} FROM reactions WHERE id = ? LIMIT 1`, [id]);
  return row === null ? null : reactionFromRow(row);
}

/**
 * pkg/data/reaction.go `Upsert`: one reaction per (user, parent). A repeat on the
 * same parent replaces the kind of the previous reaction. Answers the reaction
 * that was there before, if any, so the caller can move the counters.
 */
export async function upsertReaction(
  env: Env,
  userId: string,
  type: string,
  parentId: string,
  reaction: string,
): Promise<Reaction | null> {
  const previous = await reactionFor(env, userId, parentId);
  if (previous === null) {
    await exec(
      env,
      "INSERT INTO reactions (id, user_id, type, parent_id, reaction, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      [ksuid(), userId, type, parentId, reaction, nowMillis()],
    );
    return null;
  }
  await exec(env, "UPDATE reactions SET reaction = ? WHERE id = ?", [reaction, previous.id]);
  return previous;
}

/** Delete a reaction by id. Answers the number of rows removed. */
export async function deleteReactionRow(env: Env, id: string): Promise<number> {
  return exec(env, "DELETE FROM reactions WHERE id = ?", [id]);
}

/**
 * Apply a likes/dislikes delta to a parent and answer its counters, or null when
 * the parent does not exist or its kind is unknown. A question goes through
 * `adjustQuestionCounters`, the other kinds through one UPDATE.
 */
export async function adjustParentCounters(
  env: Env,
  type: string,
  parentId: string,
  delta: QuestionCounterDelta,
): Promise<ParentCounters | null> {
  const table = parentTable(type);
  if (table === null) {
    return null;
  }
  if (table === "questions") {
    const question = await adjustQuestionCounters(env, parentId, delta);
    return question === null ? null : { likes: question.likes, dislikes: question.dislikes };
  }
  const changed = await exec(env, `UPDATE ${table} SET likes = likes + ?, dislikes = dislikes + ? WHERE id = ?`, [
    delta.likes ?? 0,
    delta.dislikes ?? 0,
    parentId,
  ]);
  if (changed === 0) {
    return null;
  }
  const row = await queryOne<Row>(env, `SELECT likes, dislikes FROM ${table} WHERE id = ?`, [parentId]);
  return row === null ? null : { likes: Number(row.likes), dislikes: Number(row.dislikes) };
}

export function isLike(reaction: string): boolean {
  return reaction === REACTION_LIKE;
}
