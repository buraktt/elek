/**
 * Followings, ported from pkg/data/following.go and pkg/service/following.go.
 *
 * A following row belongs to the follower, so the whole list of a user lives in
 * that user's own database: `GET /following/{type}/list` is one query, not a
 * fan-out. Only the *parents* it points at (a user, a question) live in other
 * databases, and resolving them for the response is a cross-tenant read the route
 * does (`data/users-read.ts`, `data/questions.ts findQuestion`).
 *
 * Deviations from the Go code, documented where they happen:
 * - the service published a "following" feed item and dropped the Redis
 *   `followed_ids` cache in goroutines. There is no event pipeline (see
 *   data/feeds.ts) and no Redis (`d1.ts` caches nothing per user), so both are
 *   dropped; the list is read from the table every time;
 * - the Go aggregation filtered `_id` by the cursor *and* sorted by `createdAt`.
 *   The rows of one user are a short personal list, so the same order is produced
 *   in the Worker: the cursor and the page are applied to the rows of one query.
 */
import { ksuid, nowMillis, type Env } from "../core.ts";
import { exec, queryAll, type Row } from "../d1.ts";
import { followingFromRow, type Following } from "../rows.ts";

/** pkg/model/following.go `FollowingType`. */
export const FOLLOWING_TYPE_USER = "user";
export const FOLLOWING_TYPE_QUESTION = "question";

/** The page size the Go handler passed (10 followed users or questions). */
export const FOLLOWING_PAGE_SIZE = 10;

/** pkg/data/following.go `Follow`: one row, unique on (user, type, parent). */
export async function follow(
  env: Env,
  databaseId: string,
  userId: string,
  parent: string,
  type: string,
): Promise<void> {
  await exec(
    env,
    databaseId,
    "INSERT INTO followings (id, user_id, type, parent_id, created_at) VALUES (?, ?, ?, ?, ?)",
    [ksuid(), userId, type, parent, nowMillis()],
  );
}

/** pkg/data/following.go `Unfollow`: the Go filter ignored the type, and so does this. */
export async function unfollow(env: Env, databaseId: string, userId: string, parent: string): Promise<number> {
  return exec(env, databaseId, "DELETE FROM followings WHERE user_id = ? AND parent_id = ?", [userId, parent]);
}

/**
 * The followings of one type, newest first (`after` walks forwards, as in Go).
 *
 * Cost: one query in the caller's database. `after` wins over `before` — the
 * route clears `before` first, exactly like the Go handler.
 */
export async function followingsOf(
  env: Env,
  databaseId: string,
  userId: string,
  type: string,
  before: string | null,
  after: string | null,
  limit = FOLLOWING_PAGE_SIZE,
): Promise<Following[]> {
  const rows = await queryAll<Row>(
    env,
    databaseId,
    "SELECT id, user_id, type, parent_id, created_at FROM followings WHERE user_id = ? AND type = ?",
    [userId, type],
  );
  const ascending = after !== null && after.length > 0;
  const cursor = ascending ? after : before;
  const followings = rows
    .map(followingFromRow)
    .filter((following) => {
      if (cursor === null || cursor.length === 0) {
        return true;
      }
      return ascending ? following.id > cursor : following.id < cursor;
    });
  followings.sort((left, right) => {
    const leftAt = left.createdAt === undefined ? 0 : Date.parse(left.createdAt);
    const rightAt = right.createdAt === undefined ? 0 : Date.parse(right.createdAt);
    if (leftAt !== rightAt) {
      return ascending ? leftAt - rightAt : rightAt - leftAt;
    }
    return ascending ? (left.id < right.id ? -1 : 1) : left.id > right.id ? -1 : 1;
  });
  return followings.slice(0, Math.max(1, Math.trunc(limit)));
}

/** pkg/data/following.go `GetFollowedIds`: every parent the user follows, any type. */
export async function followedIds(env: Env, databaseId: string, userId: string): Promise<string[]> {
  const rows = await queryAll<Row>(env, databaseId, "SELECT parent_id FROM followings WHERE user_id = ?", [userId]);
  return rows.map((row) => String(row.parent_id ?? "")).filter((id) => id.length > 0);
}
