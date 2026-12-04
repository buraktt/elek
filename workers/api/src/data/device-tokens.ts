/**
 * Device tokens, ported from pkg/data/device_token.go and
 * pkg/service/device_token.go.
 *
 * `POST /chat/{id}/messages/create` reads the tokens of the other participants
 * to push a chat notification (`pushTokensOf`).
 *
 * The Go collection was unique on (user, device) and updated the row it found;
 * the `device_tokens` table has a unique index on `token` instead, because a push
 * token identifies a device installation and must not end up on two rows.
 * `upsertDeviceToken` therefore keys on the token first and falls back to
 * (user, device) — a re-registered device updates its row rather than failing,
 * which is what the Go upsert did.
 *
 * `POST /device/unregister` keeps the Go semantics: it deletes by (user, device),
 * so a device that is not registered is not an error.
 */
import { ksuid, nowMillis, type Env } from "../core.ts";
import { exec, queryAll, queryOne, type Row } from "../d1.ts";
import { deviceTokenFromRow, type DeviceToken } from "../rows.ts";

/** The columns of a device token row (`createdAt`/`updatedAt` are `json:"-"` in Go). */
export const DEVICE_TOKEN_COLUMNS = "id, user_id, device, token, platform";

/**
 * pkg/data/device_token.go `Upsert`: one row per token, one row per (user, device).
 *
 * Two lookups at most, then one write:
 * 1. the row that already holds the token (the same installation, maybe under a
 *    different signed-in account) is taken over — `user_id` moves to the caller;
 * 2. otherwise the row of (user, device) is refreshed with the new token (a
 *    reinstall);
 * 3. otherwise a row is inserted.
 */
export async function upsertDeviceToken(
  env: Env,
  input: { userId: string; device: string; token: string; platform: string },
): Promise<void> {
  const at = nowMillis();
  const byToken = await queryOne<Row>(
    env,
    `SELECT ${DEVICE_TOKEN_COLUMNS} FROM device_tokens WHERE token = ? LIMIT 1`,
    [input.token],
  );
  if (byToken !== null) {
    await exec(
      env,
      "UPDATE device_tokens SET user_id = ?, device = ?, platform = ?, updated_at = ? WHERE token = ?",
      [input.userId, input.device, input.platform, at, input.token],
    );
    return;
  }

  const byDevice = await queryOne<Row>(
    env,
    `SELECT ${DEVICE_TOKEN_COLUMNS} FROM device_tokens WHERE user_id = ? AND device = ? LIMIT 1`,
    [input.userId, input.device],
  );
  if (byDevice !== null) {
    await exec(env, "UPDATE device_tokens SET token = ?, platform = ?, updated_at = ? WHERE id = ?", [
      input.token,
      input.platform,
      at,
      String(byDevice.id ?? ""),
    ]);
    return;
  }

  await exec(
    env,
    "INSERT INTO device_tokens (id, user_id, device, token, platform, created_at, updated_at) " +
      "VALUES (?, ?, ?, ?, ?, ?, ?)",
    [ksuid(), input.userId, input.device, input.token, input.platform, at, at],
  );
}

/** pkg/data/device_token.go `FindByUser`: the devices of one user. */
export async function deviceTokensOf(env: Env, userId: string): Promise<DeviceToken[]> {
  const rows = await queryAll<Row>(
    env,
    `SELECT ${DEVICE_TOKEN_COLUMNS} FROM device_tokens WHERE user_id = ? ORDER BY created_at DESC`,
    [userId],
  );
  return rows.map(deviceTokenFromRow);
}

/** pkg/data/device_token.go `DeleteByUserAndDevice`. */
export async function deleteDeviceToken(env: Env, userId: string, device: string): Promise<number> {
  return exec(env, "DELETE FROM device_tokens WHERE user_id = ? AND device = ?", [userId, device]);
}

/**
 * The push tokens of another user. Answers an empty list for an empty id, so a
 * chat notification to an unknown participant is skipped instead of failing the
 * message.
 */
export async function pushTokensOf(env: Env, userId: string): Promise<DeviceToken[]> {
  if (userId.length === 0) {
    return [];
  }
  try {
    return await deviceTokensOf(env, userId);
  } catch {
    return [];
  }
}
