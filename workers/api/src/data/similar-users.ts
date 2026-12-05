/**
 * User similarity for GET /user/similar, as one exact SQL query over `votes`.
 *
 * The former implementation hashed every answer into a 1536-dimension vector
 * (question id -> slot, choice id -> value), stored it in Vectorize and searched
 * it. Hash slots collided, so two users who answered different questions could
 * share a slot, and a re-vote overwrote the old value; the ranking was a
 * similarity score, not a count. This module asks the same question directly:
 * of the caller's most informative answers, how many did another user give in
 * the same way?
 *
 * 1. `mine`: the caller's answers that carry a choice, rarest question first.
 *    "Rarest" is `choices.votes`, the number of voters of the choice (kept by
 *    `adjustQuestionCounters` in data/votes.ts). A question nobody answered and
 *    a question everybody answered say the same about one pair of users, but
 *    the rare one matches far fewer users, so it is the cheaper and better
 *    signal; capping the set keeps the join small.
 * 2. The join finds every other voter of those same (question, choice) pairs;
 *    `GROUP BY o.user_id` counts the shared answers. No rerank: a rerank over the
 *    candidates costs hundreds of milliseconds for a tiny quality gain (measured
 *    in the task that introduced this query).
 *
 * `idx_votes_question_choice_user` (migrations/d1/0003_data_votes_similarity_index.sql)
 * serves the join; `ux_votes_user_question` serves `mine`. All in one D1 round
 * trip, no network calls to Vectorize.
 */
import type { Env } from "../core.ts";
import { queryAll, type Row } from "../d1.ts";

/** How many of the caller's rarest answers the candidate query starts from. */
export const RAREST_ANSWERS = 50;

/**
 * Shared answers a user needs to be a candidate. Replaces the old Vectorize
 * score floor (0.2): with one shared answer every user who answered the same
 * question looks similar, and the order below it is noise.
 */
export const MIN_SHARED = 3;

/** How long a caller's candidate list is cached (Workers Cache API, seconds). */
export const SIMILAR_CACHE_TTL_SECONDS = 300;

/**
 * The ids of the users who answered the same way as `userId`, best first.
 *
 * Ties break on user_id so the order is deterministic (a client that pages or
 * diffs two calls sees the same list). The caller is excluded in SQL. A caller
 * with fewer than MIN_SHARED answers matches nobody: no rows, no special case.
 */
export async function similarUserIds(env: Env, userId: string, limit: number): Promise<string[]> {
  if (limit <= 0) {
    return [];
  }
  const rows = await queryAll<Row>(
    env,
    `WITH mine AS (
       SELECT v.question_id AS q, v.choice_id AS c
       FROM votes v JOIN choices ch ON ch.id = v.choice_id
       WHERE v.user_id = ? AND v.choice_id IS NOT NULL AND v.choice_id <> ''
       ORDER BY ch.votes ASC LIMIT ${RAREST_ANSWERS}
     )
     SELECT o.user_id AS user_id, COUNT(*) AS shared
     FROM mine m JOIN votes o ON o.question_id = m.q AND o.choice_id = m.c
     WHERE o.user_id <> ?
     GROUP BY o.user_id
     HAVING COUNT(*) >= ?
     ORDER BY shared DESC, o.user_id
     LIMIT ?`,
    // RAREST_ANSWERS is a module constant and part of the statement text; the
    // rest are bound in the order the placeholders appear.
    [userId, userId, MIN_SHARED, limit],
  );
  return rows.map((row) => String(row.user_id));
}

/**
 * `similarUserIds` behind a per-caller Workers Cache API entry.
 *
 * `userResponse` is caller-specific (blocking, follow state, image visibility),
 * so only the candidate ids are cached, never a response body, and the key
 * carries the caller: one user's list can never be served to another. The cache
 * lives here so it can be dropped as one block; nothing else reads these keys.
 *
 * `caches` does not exist under `node --test`, so the tests always see fresh
 * rows. A Worker has no ExecutionContext on `Ctx` (see src/http.ts), hence the
 * awaited `put`; a cache failure is logged and never fails the request.
 */
const CACHE_PATH = "similar-users";

interface CacheLike {
  match(request: Request): Promise<Response | undefined>;
  put(request: Request, response: Response): Promise<void>;
}

/** The default cache of the zone, null where the Cache API is missing. */
function defaultCache(): CacheLike | null {
  const storage = typeof caches === "undefined" ? undefined : caches.default;
  return (storage as CacheLike | undefined) ?? null;
}

/**
 * The cache key of one caller and page size. The request origin is the Worker's
 * own zone (a Cache API entry belongs to a zone); the path is not a route.
 */
function cacheKey(origin: string, userId: string, limit: number): Request {
  const path = `/${CACHE_PATH}/${encodeURIComponent(userId)}/${limit}`;
  return new Request(`${origin}${path}`, { method: "GET" });
}

/** The cached ids, or null when the entry is missing, unreadable or too old. */
async function readCached(cache: CacheLike, key: Request): Promise<string[] | null> {
  try {
    const cached = await cache.match(key);
    if (cached === undefined) {
      return null;
    }
    const body = (await cached.json()) as { ids?: unknown; at?: unknown };
    if (!Array.isArray(body.ids) || typeof body.at !== "number") {
      return null;
    }
    // The Cache-Control TTL below is the primary expiry; the timestamp makes a
    // longer-lived entry harmless if the runtime keeps it.
    if (Date.now() - body.at > SIMILAR_CACHE_TTL_SECONDS * 1000) {
      return null;
    }
    return body.ids.filter((id): id is string => typeof id === "string");
  } catch {
    return null;
  }
}

async function writeCached(cache: CacheLike, key: Request, ids: string[]): Promise<void> {
  try {
    await cache.put(
      key,
      new Response(JSON.stringify({ ids, at: Date.now() }), {
        headers: {
          "content-type": "application/json",
          "cache-control": `max-age=${SIMILAR_CACHE_TTL_SECONDS}`,
        },
      }),
    );
  } catch (error) {
    console.error(
      "similar-users: cache write:",
      error instanceof Error ? error.message : String(error),
    );
  }
}

/**
 * The candidate ids of one caller, cached for SIMILAR_CACHE_TTL_SECONDS.
 * Only a non-empty answer is cached: an empty list usually means "has not voted
 * yet" and would keep a fresh user invisible for the whole TTL.
 */
export async function cachedSimilarUserIds(
  env: Env,
  userId: string,
  limit: number,
  origin: string,
): Promise<string[]> {
  const cache = defaultCache();
  const key = cache === null ? null : cacheKey(origin, userId, limit);
  if (cache !== null && key !== null) {
    const cached = await readCached(cache, key);
    if (cached !== null) {
      return cached;
    }
  }
  const ids = await similarUserIds(env, userId, limit);
  if (cache !== null && key !== null && ids.length > 0) {
    await writeCached(cache, key, ids);
  }
  return ids;
}
