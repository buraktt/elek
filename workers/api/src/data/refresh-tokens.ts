/**
 * The caller's `refresh_tokens` table.
 *
 * The Go API stored the 64 hex character token itself as the Mongo `_id`
 * (pkg/service/refresh_token.go) and never expired or rotated it. The Worker
 * keeps the same wire format (64 hex characters, `newRefreshToken()`) but stores
 * only the sha256 of it — a database dump must not be a list of usable
 * credentials — and enforces the 30 day lifetime that
 * `REFRESH_TOKEN_TTL_DAYS` defines.
 *
 * Because the id is the hash, "which user does this token belong to?" is not
 * answerable without the tenant registry: the row lives in the owner's database,
 * so the refresh endpoint fans out like the login does (see
 * `findRefreshTokenAcrossTenants`).
 */
import type { Env } from "../core.ts";
import { nowMillis, REFRESH_TOKEN_TTL_DAYS } from "../core.ts";
import { newRefreshToken, refreshTokenHash } from "../auth.ts";
import { exec, fanoutFirst, queryOne } from "../d1.ts";
import { refreshTokenFromRow, type RefreshToken } from "../rows.ts";

const COLUMNS = "id, user_id, user_agent, created_at";
const INSERT = `INSERT INTO refresh_tokens (${COLUMNS}) VALUES (?, ?, ?, ?)`;
const SELECT_BY_ID = `SELECT ${COLUMNS} FROM refresh_tokens WHERE id = ? LIMIT 1`;

const REFRESH_TOKEN_TTL_MS = REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000;

/** The sha256 of a token, which is the stored primary key. */
export async function refreshTokenId(token: string): Promise<string> {
  return refreshTokenHash(token);
}

/**
 * Mint a refresh token for user and store its hash. Answers the plain token —
 * the only moment it exists, exactly like the Go `Create`.
 */
export async function createRefreshToken(
  env: Env,
  databaseId: string,
  input: { userId: string; userAgent: string },
): Promise<string> {
  const token = newRefreshToken();
  const id = await refreshTokenId(token);
  await exec(env, databaseId, INSERT, [id, input.userId, input.userAgent, nowMillis()]);
  return token;
}

/** The stored token row for a plain token, or null (a miss is not an error). */
export async function findRefreshToken(
  env: Env,
  databaseId: string,
  token: string,
): Promise<RefreshToken | null> {
  const id = await refreshTokenId(token);
  const row = await queryOne(env, databaseId, SELECT_BY_ID, [id]);
  return row === null ? null : refreshTokenFromRow(row);
}

/** A stored token together with the tenant database it belongs to. */
export interface LocatedRefreshToken {
  tenantKey: string;
  databaseId: string;
  refreshToken: RefreshToken;
}

/** Find a refresh token in whichever tenant database holds it (cost: one query per tenant). */
export async function findRefreshTokenAcrossTenants(
  env: Env,
  token: string,
): Promise<LocatedRefreshToken | null> {
  const id = await refreshTokenId(token);
  return fanoutFirst(env, async (databaseId, tenantKey) => {
    const row = await queryOne(env, databaseId, SELECT_BY_ID, [id]);
    return row === null ? null : { tenantKey, databaseId, refreshToken: refreshTokenFromRow(row) };
  });
}

/** Revoke one token (rotation). Answers the number of rows removed. */
export async function deleteRefreshToken(env: Env, databaseId: string, token: string): Promise<number> {
  const id = await refreshTokenId(token);
  return exec(env, databaseId, "DELETE FROM refresh_tokens WHERE id = ?", [id]);
}

/** Revoke every token of one user; used when the account goes away. */
export async function deleteRefreshTokensOfUser(
  env: Env,
  databaseId: string,
  userId: string,
): Promise<number> {
  return exec(env, databaseId, "DELETE FROM refresh_tokens WHERE user_id = ?", [userId]);
}

/** True when the row is older than REFRESH_TOKEN_TTL_DAYS; the Go code never expired tokens. */
export function isRefreshTokenExpired(
  refreshToken: RefreshToken,
  now: number = nowMillis(),
): boolean {
  if (refreshToken.createdAt === undefined) {
    return false;
  }
  const createdAt = Date.parse(refreshToken.createdAt);
  if (Number.isNaN(createdAt)) {
    return false;
  }
  return now - createdAt > REFRESH_TOKEN_TTL_MS;
}

/**
 * Rotate: revoke the presented token and mint a replacement in the same database.
 * Rotation is the Worker's addition; the Go refresh endpoint reused the token
 * forever.
 */
export async function rotateRefreshToken(
  env: Env,
  databaseId: string,
  oldToken: string,
  input: { userId: string; userAgent: string },
): Promise<string> {
  await deleteRefreshToken(env, databaseId, oldToken);
  return createRefreshToken(env, databaseId, input);
}
