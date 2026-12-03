/**
 * Reading users across tenants.
 *
 * Every user owns a database, but almost every endpoint needs the public part
 * of *some* user: the author of a question, a chat participant, the members of
 * a following list, the people in the feed. Those reads fan out, and this
 * module is the one place that knows how a user row becomes an API user.
 *
 * Writes (registration, profile updates, onboarding state) belong to
 * `data/users.ts` and stay in the user's own database.
 */
import type { Env } from "../core.ts";
import { queryAll, queryOne, tenantOf, type Row } from "../d1.ts";
import { ageFromBirthdate, userFromRow, type User } from "../rows.ts";

/** Every row of one user's database by id, or null when the tenant is not provisioned. */
export async function readUserRow(env: Env, userId: string): Promise<Row | null> {
  const tenant = await tenantOf(env, userId);
  if (tenant === null) {
    return null;
  }
  return queryOne(env, tenant.databaseId, "SELECT * FROM users WHERE id = ? LIMIT 1", [userId]);
}

export async function readUser(env: Env, userId: string): Promise<User | null> {
  const row = await readUserRow(env, userId);
  return row === null ? null : userFromRow(row);
}

/** Resolve many user ids that may live in different databases, in parallel. */
export async function readUsers(env: Env, userIds: string[]): Promise<Map<string, User>> {
  const unique = [...new Set(userIds.filter((id) => id.length > 0))];
  const users = await Promise.all(unique.map(async (id) => [id, await readUser(env, id)] as const));
  const found = new Map<string, User>();
  for (const [id, user] of users) {
    if (user !== null) {
      found.set(id, user);
    }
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

/** All user ids that have a database (used by the statistics/debug routes). */
export async function countUsers(env: Env, databaseId: string): Promise<number> {
  const row = await queryOne<{ total: number }>(
    env,
    databaseId,
    "SELECT COUNT(*) AS total FROM users",
  );
  return row === null ? 0 : Number(row.total);
}

export async function listUserRows(env: Env, databaseId: string): Promise<Row[]> {
  return queryAll(env, databaseId, "SELECT * FROM users ORDER BY created_at DESC");
}
