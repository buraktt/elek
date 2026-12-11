/**
 * Badges, ported from pkg/data/badge.go and pkg/service/badge.go.
 *
 * `GET /badge/{userID}` is one query over `badges` filtered by the user.
 *
 * The response is the Go `model.UserBadgeResponse` — `{badge, meta, expiresAt}`,
 * *not* the stored row: the Go repository decoded the documents straight into that
 * struct, so `id`, `user` and `createdAt` never reached the client.
 *
 * Deviations from the Go code, documented where they happen:
 * - the service cached the list in Redis for 24 hours (or until the soonest
 *   expiry) and dropped the cache on create. There is no Redis here, so the list
 *   is read on every request;
 * - Mongo reaped expired badges with a TTL index on `expiresAt`. D1 has no TTL,
 *   so an expired row stays in the table and is answered like any other row; the
 *   clients compare `expiresAt` themselves (data/questions.ts `hasActiveBadge`
 *   does the same when it decides whether a badge counts).
 */
import type { Env } from "../core.ts";
import { ksuid, nowMillis } from "../core.ts";
import { exec, queryAll, type Param, type Row } from "../d1.ts";
import { str } from "../rows.ts";

/** pkg/model/constant.go `BadgeVoteNotAllowed`: blocks the next question. */
export const BADGE_VOTE_NOT_ALLOWED = "kurtlu";
/** pkg/model/constant.go `BadgeModerator`: bypasses the daily vote gate. */
export const BADGE_MODERATOR = "origamici";

/** model.UserBadgeResponse: the only badge fields the Go API answered. */
export interface UserBadgeResponse {
  badge: string;
  meta?: unknown;
  expiresAt?: string;
}

/**
 * Insert a badge (pkg/service/badge.go `Create`). `meta` is stored as JSON text;
 * `expiresAtMillis` null means the badge never expires.
 */
export async function createBadge(
  env: Env,
  input: { userId: string; badge: string; meta?: unknown; expiresAtMillis?: number | null },
): Promise<void> {
  const meta: Param = JSON.stringify(input.meta ?? {});
  await exec(env, "INSERT INTO badges (id, user_id, badge, meta, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)", [
    ksuid(),
    input.userId,
    input.badge,
    meta,
    nowMillis(),
    input.expiresAtMillis ?? null,
  ]);
}

/** Every badge row of a user. */
export async function badgesOf(env: Env, userId: string): Promise<UserBadgeResponse[]> {
  if (userId.length === 0) {
    return [];
  }
  const rows = await queryAll<Row>(
    env,
    "SELECT badge, meta, expires_at FROM badges WHERE user_id = ? ORDER BY created_at DESC, id DESC",
    [userId],
  );
  return rows.map(userBadgeResponse);
}

/** How many badge rows a user has: the number `badgesOf` lists, for the profile card. */
export async function badgeCountOf(env: Env, userId: string): Promise<number> {
  if (userId.length === 0) {
    return 0;
  }
  const rows = await queryAll<Row>(env, "SELECT id FROM badges WHERE user_id = ?", [userId]);
  return rows.length;
}

/**
 * One row as `model.UserBadgeResponse`: `meta` and `expiresAt` are `omitempty` in
 * Go, and omitempty also drops an empty map, which is what the column defaults to
 * (`'{}'`).
 */
export function userBadgeResponse(row: Row): UserBadgeResponse {
  const response: UserBadgeResponse = { badge: str(row.badge) };
  const meta = parseMeta(row.meta);
  if (meta !== undefined && !isEmptyObject(meta)) {
    response.meta = meta;
  }
  const expiresAt = Number(row.expires_at);
  if (row.expires_at !== null && row.expires_at !== undefined && Number.isFinite(expiresAt)) {
    response.expiresAt = new Date(expiresAt).toISOString();
  }
  return response;
}

/** omitempty also drops an empty map, which is what the `meta` column defaults to. */
function isEmptyObject(value: unknown): boolean {
  return typeof value === "object" && value !== null && !Array.isArray(value) && Object.keys(value).length === 0;
}

function parseMeta(value: unknown): unknown {
  if (typeof value !== "string" || value.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return undefined;
  }
}
