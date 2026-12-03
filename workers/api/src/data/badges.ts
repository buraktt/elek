/**
 * Badges, ported from pkg/data/badge.go and pkg/service/badge.go.
 *
 * A badge is held by a user and its rows live in that user's own database, so
 * `GET /badge/{userID}` is one query in the target's database (`tenantOf` +
 * `queryAll`, see `data/users-read.ts` for the same pattern).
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
import { queryAll, tenantOf, type Row } from "../d1.ts";
import { str } from "../rows.ts";

/** model.UserBadgeResponse: the only badge fields the Go API answered. */
export interface UserBadgeResponse {
  badge: string;
  meta?: unknown;
  expiresAt?: string;
}

/** Every badge row of a user, from the user's own database. */
export async function badgesOf(env: Env, userId: string): Promise<UserBadgeResponse[]> {
  if (userId.length === 0) {
    return [];
  }
  const tenant = await tenantOf(env, userId);
  if (tenant === null) {
    // No tenant, no rows: the Go query over an empty collection answered nil.
    return [];
  }
  const rows = await queryAll<Row>(
    env,
    tenant.databaseId,
    "SELECT badge, meta, expires_at FROM badges WHERE user_id = ? ORDER BY created_at DESC, id DESC",
    [userId],
  );
  return rows.map(userBadgeResponse);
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
