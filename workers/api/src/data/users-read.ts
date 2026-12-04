/**
 * Reads of the `users` table by id, for the public projection of any user.
 *
 * Almost every endpoint needs the public part of *some* user: the author of a
 * question, a chat participant, the members of a following list, the people in
 * the feed. This module is the one place that knows how a user row becomes an API
 * user. Writes (registration, profile updates, onboarding state) live in
 * `data/users.ts`.
 */
import type { Env } from "../core.ts";
import { queryAll, queryOne, type Row } from "../d1.ts";
import { ageFromBirthdate, userFromRow, type User } from "../rows.ts";

/** The row of one user by id, or null when it does not exist. */
export async function readUserRow(env: Env, userId: string): Promise<Row | null> {
  return queryOne(env, "SELECT * FROM users WHERE id = ? LIMIT 1", [userId]);
}

export async function readUser(env: Env, userId: string): Promise<User | null> {
  const row = await readUserRow(env, userId);
  return row === null ? null : userFromRow(row);
}

/** Resolve many user ids in one query; ids that do not exist are absent from the map. */
export async function readUsers(env: Env, userIds: string[]): Promise<Map<string, User>> {
  const unique = [...new Set(userIds.filter((id) => id.length > 0))];
  const found = new Map<string, User>();
  if (unique.length === 0) {
    return found;
  }
  const placeholders = unique.map(() => "?").join(", ");
  const rows = await queryAll(env, `SELECT * FROM users WHERE id IN (${placeholders})`, unique);
  for (const row of rows) {
    found.set(String(row.id), userFromRow(row));
  }
  return found;
}

/** Public projection used by lists (followings, feed, chat participants). */
export interface PublicUser {
  id: string;
  name: string;
  profileImage: string;
  age: number;
}

export function publicUser(user: User): PublicUser {
  return {
    id: user.id,
    name: user.name,
    profileImage: user.profileImage ?? "",
    age: ageFromBirthdate(user.birthdate),
  };
}

export async function readPublicUsers(env: Env, userIds: string[]): Promise<Map<string, PublicUser>> {
  const users = await readUsers(env, userIds);
  const projection = new Map<string, PublicUser>();
  for (const [id, user] of users) {
    projection.set(id, publicUser(user));
  }
  return projection;
}

/** Chat and comment copies keep the author's display data inline; refresh it on write. */
export async function displayDataOf(
  env: Env,
  userId: string,
): Promise<{ name: string; profileImage: string; age: number }> {
  const user = await readUser(env, userId);
  if (user === null) {
    return { name: "", profileImage: "", age: 0 };
  }
  return {
    name: user.name,
    profileImage: user.profileImage ?? "",
    age: ageFromBirthdate(user.birthdate),
  };
}

/** The number of registered users (statistics/debug routes). */
export async function countUsers(env: Env): Promise<number> {
  const row = await queryOne<{ total: number }>(env, "SELECT COUNT(*) AS total FROM users");
  return row === null ? 0 : Number(row.total);
}

export async function listUserRows(env: Env): Promise<Row[]> {
  return queryAll(env, "SELECT * FROM users ORDER BY created_at DESC");
}
