/**
 * The `refresh_tokens` table.
 *
 * The Go API stored the 64 hex character token itself as the Mongo `_id`
 * (pkg/service/refresh_token.go) and never expired or rotated it. The Worker
 * keeps the same wire format (64 hex characters, `newRefreshToken()`) but stores
 * only the sha256 of it — a database dump must not be a list of usable
 * credentials — and enforces the 30 day lifetime that
 * `REFRESH_TOKEN_TTL_DAYS` defines.
 */
import type { Env } from "../core.ts";
import { nowMillis, REFRESH_TOKEN_TTL_DAYS } from "../core.ts";
import { newRefreshToken, refreshTokenHash } from "../auth.ts";
import { exec, queryOne } from "../d1.ts";
import { refreshTokenFromRow, type RefreshToken } from "../rows.ts";

const COLUMNS = "id, user_id, user_agent, created_at";
const INSERT = `INSERT INTO refresh_tokens (${COLUMNS}) VALUES (?, ?, ?, ?)`;
const SELECT_BY_ID = `SELECT ${COLUMNS} FROM refresh_tokens WHERE id = ? LIMIT 1`;

const REFRESH_TOKEN_TTL_MS = REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000;

/**
 * Mint a refresh token for user and store its hash. Answers the plain token —
 * the only moment it exists, exactly like the Go `Create`.
 */
export async function createRefreshToken(env: Env, input: { userId: string; userAgent: string }): Promise<string> {
  const token = newRefreshToken();
  const id = await refreshTokenHash(token);
  await exec(env, INSERT, [id, input.userId, input.userAgent, nowMillis()]);
  return token;
}

/** The stored token row for a plain token, or null (a miss is not an error). */
export async function findRefreshToken(env: Env, token: string): Promise<RefreshToken | null> {
  const id = await refreshTokenHash(token);
  const row = await queryOne(env, SELECT_BY_ID, [id]);
  return row === null ? null : refreshTokenFromRow(row);
}

/** Revoke one token. Answers the number of rows removed. */
export async function deleteRefreshToken(env: Env, token: string): Promise<number> {
  const id = await refreshTokenHash(token);
  return exec(env, "DELETE FROM refresh_tokens WHERE id = ?", [id]);
}

/** True when the row is older than REFRESH_TOKEN_TTL_DAYS; the Go code never expired tokens. */
export function isRefreshTokenExpired(refreshToken: RefreshToken, now: number = nowMillis()): boolean {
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
 * Rotate: revoke the presented token and mint a replacement. Rotation is the
 * Worker's addition; the Go refresh endpoint reused the token forever.
 */
export async function rotateRefreshToken(
  env: Env,
  oldToken: string,
  input: { userId: string; userAgent: string },
): Promise<string> {
  await deleteRefreshToken(env, oldToken);
  return createRefreshToken(env, input);
}
