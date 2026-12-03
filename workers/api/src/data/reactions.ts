/**
 * Reactions, ported from pkg/data/reaction.go and pkg/service/reaction.go.
 *
 * A reaction row belongs to the user who reacted, so it lives in that user's
 * database (unique on the reacting user and the parent). The parent is somebody
 * else's row — a question, a comment or a user — and its likes/dislikes counters
 * are denormalized on the parent, exactly like the Go code:
 *
 * - create: a first reaction increments the parent counter of that side;
 * - change: the new side is incremented and the other one decremented;
 * - same reaction again: nothing happens and the handler answers `null`
 *   (the Go service returned `nil, nil`);
 * - delete: the counter of the removed side is decremented.
 *
 * The parent's database is resolved per type: a question and a comment can be in
 * any tenant database (`fanoutFirst`), a user *is* a tenant (`tenantOf`). The
 * Go `findOneAndUpdate` used `upsert: true`, so reacting to an unknown parent
 * created an empty document with the counter at 1. That is not reproduced: the
 * tenant schema has NOT NULL columns a stub row would leave empty, and an
 * empty question would show up in listings. An unknown parent answers with the
 * counters it has, which is 0.
 */
import type { Env } from "../core.ts";
import { ksuid, nowMillis } from "../core.ts";
import { exec, fanoutFirst, queryOne, tenantOf, type Row } from "../d1.ts";
import { reactionFromRow, type Reaction } from "../rows.ts";
import { adjustQuestionCounters } from "./questions.ts";

/** Parent kinds a reaction can point at (model.ReactionType). */
export const REACTION_TYPES = ["question", "user", "comment"] as const;
export type ReactionType = (typeof REACTION_TYPES)[number];
/** The two reactions (model.ReactionEnum). */
export const REACTION_LIKE = "like";
export const REACTION_DISLIKE = "dislike";

/** The likes and dislikes of a parent, as the reaction response reports them. */
export interface ParentCounters {
  likes: number;
  dislikes: number;
}

/** The reaction of one user on one parent, from the reactor's database. */
export async function reactionFor(
  env: Env,
  databaseId: string,
  userId: string,
  parentId: string,
): Promise<Reaction | null> {
  const row = await queryOne<Row>(
    env,
    databaseId,
    "SELECT id, user_id, type, parent_id, reaction, created_at FROM reactions " +
      "WHERE user_id = ? AND parent_id = ? ORDER BY created_at DESC LIMIT 1",
    [userId, parentId],
  );
  return row === null ? null : reactionFromRow(row);
}

export async function reactionById(env: Env, databaseId: string, id: string): Promise<Reaction | null> {
  const row = await queryOne<Row>(
    env,
    databaseId,
    "SELECT id, user_id, type, parent_id, reaction, created_at FROM reactions WHERE id = ? LIMIT 1",
    [id],
  );
  return row === null ? null : reactionFromRow(row);
}

/**
 * pkg/data/reaction.go `CreateReaction`: upsert the reaction of a user on a
 * parent and answer the *previous* one (null when this was the first). The Go
 * code matched on user + parent only, ignoring the type; the unique index of the
 * tenant schema is (user_id, type, parent_id), a superset, so the same match is
 * kept.
 */
export async function upsertReaction(
  env: Env,
  databaseId: string,
  userId: string,
  type: string,
  parentId: string,
  reaction: string,
): Promise<Reaction | null> {
  const existing = await reactionFor(env, databaseId, userId, parentId);
  if (existing === null) {
    await exec(
      env,
      databaseId,
      "INSERT INTO reactions (id, user_id, type, parent_id, reaction, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      [ksuid(), userId, type, parentId, reaction, nowMillis()],
    );
    return null;
  }
  if (existing.reaction !== reaction) {
    await exec(env, databaseId, "UPDATE reactions SET reaction = ? WHERE id = ?", [reaction, existing.id]);
  }
  return existing;
}

/**
 * Find a reaction by id, wherever it lives.
 *
 * The caller's own database is asked first, which is where every legitimate
 * removal is; only a miss fans out over the other tenants, so that a reaction of
 * somebody else still answers the Go handler's 403 FORBIDDEN instead of a 500.
 * Cost: one query, or one query per tenant for an id the caller does not own.
 */
export async function findReaction(
  env: Env,
  callerDatabaseId: string,
  id: string,
): Promise<{ databaseId: string; reaction: Reaction } | null> {
  const own = await reactionById(env, callerDatabaseId, id);
  if (own !== null) {
    return { databaseId: callerDatabaseId, reaction: own };
  }
  return fanoutFirst<{ databaseId: string; reaction: Reaction }>(env, async (databaseId) => {
    if (databaseId === callerDatabaseId) {
      return null;
    }
    const reaction = await reactionById(env, databaseId, id);
    return reaction === null ? null : { databaseId, reaction };
  });
}

/** pkg/data/reaction.go `DeleteReaction`: the row of the reactor's database. */
export async function deleteReactionRow(env: Env, databaseId: string, id: string): Promise<number> {
  return exec(env, databaseId, "DELETE FROM reactions WHERE id = ?", [id]);
}

/** Where the counters of a parent live. */
interface ParentLocation {
  databaseId: string;
  table: "questions" | "users" | "comments";
}

/**
 * Resolve the database that owns a reaction parent.
 *
 * Cost: a question or a comment is a `fanoutFirst` over every tenant database
 * (the registry lookup is cached); a user is a single registry lookup.
 */
export async function parentLocation(env: Env, type: string, parentId: string): Promise<ParentLocation | null> {
  if (parentId.length === 0) {
    return null;
  }
  if (type === "user") {
    const tenant = await tenantOf(env, parentId);
    return tenant === null ? null : { databaseId: tenant.databaseId, table: "users" };
  }
  if (type === "question") {
    return fanoutFirst<ParentLocation>(env, async (databaseId) => {
      // A question exists or it does not; only its presence matters here.
      const row = await queryOne<Row>(env, databaseId, "SELECT id FROM questions WHERE id = ? LIMIT 1", [parentId]);
      return row === null ? null : { databaseId, table: "questions" };
    });
  }
  if (type === "comment") {
    return fanoutFirst<ParentLocation>(env, async (databaseId) => {
      const row = await queryOne<Row>(env, databaseId, "SELECT id FROM comments WHERE id = ? LIMIT 1", [parentId]);
      return row === null ? null : { databaseId, table: "comments" };
    });
  }
  // The Go code cast the request's type without validating it: an unknown type
  // stored the reaction and moved no counter.
  return null;
}

/**
 * Move the likes/dislikes of a reaction parent and answer the counters after it.
 *
 * `delta` carries both sides so a change of reaction (like -> dislike) is one
 * read and one write, the way the Go code's two `$inc` calls ended up. A parent
 * that no longer exists answers null and moves nothing.
 */
export async function adjustParentCounters(
  env: Env,
  type: string,
  parentId: string,
  delta: { likes?: number; dislikes?: number },
): Promise<ParentCounters | null> {
  const location = await parentLocation(env, type, parentId);
  if (location === null) {
    return null;
  }
  if (location.table === "questions") {
    const question = await adjustQuestionCounters(env, location.databaseId, parentId, delta);
    return question === null ? null : { likes: question.likes, dislikes: question.dislikes };
  }

  const columns = "likes, dislikes";
  const row = await queryOne<Row>(
    env,
    location.databaseId,
    `SELECT ${columns} FROM ${location.table} WHERE id = ? LIMIT 1`,
    [parentId],
  );
  if (row === null) {
    return null;
  }
  const likes = Number(row.likes ?? 0) + (delta.likes ?? 0);
  const dislikes = Number(row.dislikes ?? 0) + (delta.dislikes ?? 0);
  await exec(env, location.databaseId, `UPDATE ${location.table} SET likes = ?, dislikes = ? WHERE id = ?`, [
    likes,
    dislikes,
    parentId,
  ]);
  return { likes, dislikes };
}

/** "like" is the only positive reaction; everything else counts as a dislike, like the Go `if`. */
export function isLike(reaction: string): boolean {
  return reaction === REACTION_LIKE;
}
