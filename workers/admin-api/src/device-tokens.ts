/**
 * /api/device-tokens, /api/device-tokens/platforms and
 * /api/device-token/<deviceTokenId>.
 *
 * Ported from admin/src/server/device-tokens.ts. The list joins the owner's
 * name from `users` ("Unknown User" when the row is gone), filters, orders by
 * `_id` descending and pages in SQL.
 */
import type { Param, Row } from "./d1.ts";
import { exec, queryAll, queryOne } from "./d1.ts";
import type { Router } from "./router.ts";
import { filtersFrom, intValue, jsonResponse, nonEmptyString, notFound, readJsonBody, stringValue } from "./http.ts";
import { withPermission } from "./require-auth.ts";
import { clampPage, clampPageSize, DEFAULT_PAGE_SIZE, pageOf, pageOffset } from "./pagination.ts";
import { likePattern, readIso, readText } from "./rows.ts";
import type { Env } from "./env.ts";

const DEVICE_TOKEN_COLUMNS = "id, user_id, device, token, platform, created_at, updated_at";

export interface DeviceTokenListItem {
  _id: string;
  user: string;
  userName: string;
  device: string;
  platform: string;
  createdAt: string;
  updatedAt: string;
}

export interface DeviceTokenDetail {
  _id: string;
  user: string;
  device: string;
  createdAt: string;
  platform: string;
  token: string;
  updatedAt: string;
}

export function mapDeviceTokenListItem(row: Row): DeviceTokenListItem {
  const userName = readText(row, "user_name");
  return {
    _id: readText(row, "id"),
    user: readText(row, "user_id"),
    userName: userName.length > 0 ? userName : "Unknown User",
    device: readText(row, "device"),
    platform: readText(row, "platform"),
    createdAt: readIso(row, "created_at") ?? "",
    updatedAt: readIso(row, "updated_at") ?? "",
  };
}

export function mapDeviceTokenDetail(row: Row): DeviceTokenDetail {
  return {
    _id: readText(row, "id"),
    user: readText(row, "user_id"),
    device: readText(row, "device"),
    createdAt: readIso(row, "created_at") ?? "",
    platform: readText(row, "platform"),
    token: readText(row, "token"),
    updatedAt: readIso(row, "updated_at") ?? "",
  };
}

async function findDeviceToken(env: Env, deviceTokenId: string): Promise<Row | null> {
  return queryOne<Row>(env, `SELECT ${DEVICE_TOKEN_COLUMNS} FROM device_tokens WHERE id = ?`, [deviceTokenId]);
}

export function register(router: Router): void {
  router.post(
    "/api/device-tokens",
    withPermission("device-tokens.read", async (ctx) => {
      const body = await readJsonBody(ctx.request);
      const page = clampPage(intValue(body.page, 1));
      const pageSize = clampPageSize(intValue(body.pageSize, DEFAULT_PAGE_SIZE));
      const filters = filtersFrom(body);
      const search = nonEmptyString(filters.search);
      const platform = nonEmptyString(filters.platform);
      const user = nonEmptyString(filters.user);

      const conditions: string[] = [];
      const params: Param[] = [];
      if (search !== undefined) {
        conditions.push("(d.device LIKE ? ESCAPE '\\' OR d.token LIKE ? ESCAPE '\\')");
        params.push(likePattern(search), likePattern(search));
      }
      if (platform !== undefined) {
        conditions.push("d.platform = ?");
        params.push(platform);
      }
      if (user !== undefined) {
        conditions.push("d.user_id = ?");
        params.push(user);
      }
      const where = conditions.length > 0 ? ` WHERE ${conditions.join(" AND ")}` : "";

      const counted = await queryOne<{ total: number }>(
        ctx.env,
        `SELECT COUNT(*) AS total FROM device_tokens d${where}`,
        params,
      );
      const rows = await queryAll(
        ctx.env,
        `SELECT d.id, d.user_id, d.device, d.token, d.platform, d.created_at, d.updated_at, u.name AS user_name
         FROM device_tokens d LEFT JOIN users u ON u.id = d.user_id${where}
         ORDER BY d.id DESC LIMIT ? OFFSET ?`,
        [...params, pageSize, pageOffset(page, pageSize)],
      );

      const result = pageOf(rows.map(mapDeviceTokenListItem), counted?.total ?? 0, page, pageSize);
      return jsonResponse({
        deviceTokens: result.items,
        total: result.total,
        page: result.page,
        pageSize: result.pageSize,
        totalPages: result.totalPages,
      });
    }),
  );

  router.get(
    "/api/device-tokens/platforms",
    withPermission("device-tokens.read", async (ctx) => {
      const rows = await queryAll(
        ctx.env,
        "SELECT DISTINCT platform FROM device_tokens WHERE platform <> '' ORDER BY platform ASC",
      );
      return jsonResponse(rows.map((row) => readText(row, "platform")));
    }),
  );

  router.get(
    "/api/device-token/:deviceTokenId",
    withPermission("device-tokens.read", async (ctx) => {
      const deviceTokenId = ctx.params.deviceTokenId ?? "";
      const found = await findDeviceToken(ctx.env, deviceTokenId);
      if (found === null) {
        return notFound("Device token not found");
      }
      return jsonResponse(mapDeviceTokenDetail(found));
    }),
  );

  router.put(
    "/api/device-token/:deviceTokenId",
    withPermission("device-tokens.write", async (ctx) => {
      const deviceTokenId = ctx.params.deviceTokenId ?? "";
      const body = await readJsonBody(ctx.request);
      const found = await findDeviceToken(ctx.env, deviceTokenId);
      if (found === null) {
        return notFound("Device token not found");
      }

      const assignments: string[] = [];
      const params: Param[] = [];
      const platform = stringValue(body.platform);
      if (platform !== undefined) {
        assignments.push("platform = ?");
        params.push(platform);
      }
      const token = stringValue(body.token);
      if (token !== undefined) {
        assignments.push("token = ?");
        params.push(token);
      }
      assignments.push("updated_at = ?");
      params.push(Date.now());

      await exec(ctx.env, `UPDATE device_tokens SET ${assignments.join(", ")} WHERE id = ?`, [
        ...params,
        deviceTokenId,
      ]);

      const updated = await findDeviceToken(ctx.env, deviceTokenId);
      if (updated === null) {
        return notFound("Device token not found");
      }
      return jsonResponse(mapDeviceTokenDetail(updated));
    }),
  );

  router.delete(
    "/api/device-token/:deviceTokenId",
    withPermission("device-tokens.write", async (ctx) => {
      const deviceTokenId = ctx.params.deviceTokenId ?? "";
      const found = await findDeviceToken(ctx.env, deviceTokenId);
      if (found === null) {
        return notFound("Device token not found");
      }
      await exec(ctx.env, "DELETE FROM device_tokens WHERE id = ?", [deviceTokenId]);
      return jsonResponse({ success: true });
    }),
  );
}
