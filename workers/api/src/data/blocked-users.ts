/**
 * Blocked users, ported from pkg/data/blocked_user.go and
 * pkg/service/blocked_user.go.
 *
 * A block belongs to the blocker: one row in `blocked_users`, unique on
 * (user, blocked user). `POST /chat/create` asks both directions with `isBlocked`.
 *
 * `GET /user/blocked_users` is one query; the names of the blocked users are read
 * by the route (`data/users-read.ts`).
 */
import { ksuid, nowMillis, type Env } from "../core.ts";
import { exec, queryAll, queryOne, type Row } from "../d1.ts";
import { blockedUserFromRow, type BlockedUser } from "../rows.ts";

/** The page size the Go handler passed (10 blocked users). */
export const BLOCKED_USER_PAGE_SIZE = 10;

/** pkg/data/blocked_user.go `IsBlocked`: has `blockerId` blocked `blockedId`? */
export async function isBlocked(env: Env, blockerId: string, blockedId: string): Promise<boolean> {
  if (blockedId.length === 0) {
    return false;
  }
  const row = await queryOne<Row>(
    env,
    "SELECT id FROM blocked_users WHERE user_id = ? AND blocked_user_id = ? LIMIT 1",
    [blockerId, blockedId],
  );
  return row !== null;
}

/**
 * pkg/data/blocked_user.go `BlockUser`: insert the row.
 *
 * The unique index on (user_id, blocked_user_id) turns a second block into an
 * error, which the Go handler answered with 500 "user may be blocked before"; the
 * route keeps that answer (an insert that D1 refuses throws, it does not upsert).
 */
export async function block(env: Env, userId: string, blockedUserId: string): Promise<void> {
  await exec(env, "INSERT INTO blocked_users (id, user_id, blocked_user_id, created_at) VALUES (?, ?, ?, ?)", [
    ksuid(),
    userId,
    blockedUserId,
    nowMillis(),
  ]);
}

/** pkg/data/blocked_user.go `RemoveBlock`: a block the user does not have is not an error. */
export async function unblock(env: Env, userId: string, blockedUserId: string): Promise<number> {
  return exec(env, "DELETE FROM blocked_users WHERE user_id = ? AND blocked_user_id = ?", [userId, blockedUserId]);
}

/**
 * The blocked users of one user, newest first (`after` walks forwards).
 *
 * The Go aggregation filtered `_id` by the cursor, sorted by `createdAt` and cut
 * the page. The blocked list is a short personal list, so the same order is
 * produced in the Worker from one query.
 */
export async function blockedUsersOf(
  env: Env,
  userId: string,
  before: string | null,
  after: string | null,
  limit = BLOCKED_USER_PAGE_SIZE,
): Promise<BlockedUser[]> {
  const rows = await queryAll<Row>(
    env,
    "SELECT id, user_id, blocked_user_id, created_at FROM blocked_users WHERE user_id = ?",
    [userId],
  );
  const ascending = after !== null && after.length > 0;
  const cursor = ascending ? after : before;
  const blocked = rows.map(blockedUserFromRow).filter((row) => {
    if (cursor === null || cursor.length === 0) {
      return true;
    }
    return ascending ? row.id > cursor : row.id < cursor;
  });
  blocked.sort((left, right) => {
    const leftAt = left.createdAt === undefined ? 0 : Date.parse(left.createdAt);
    const rightAt = right.createdAt === undefined ? 0 : Date.parse(right.createdAt);
    if (leftAt !== rightAt) {
      return ascending ? leftAt - rightAt : rightAt - leftAt;
    }
    return ascending ? (left.id < right.id ? -1 : 1) : left.id > right.id ? -1 : 1;
  });
  return blocked.slice(0, Math.max(1, Math.trunc(limit)));
}
