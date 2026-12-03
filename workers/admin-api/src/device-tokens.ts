/**
 * /api/device-tokens, /api/device-tokens/platforms and
 * /api/device-token/<deviceTokenId>.
 *
 * Ported from admin/src/server/device-tokens.ts. The list joins the owner's
 * name from the tenant's `users` table ("Unknown User" when the row is gone)
 * and is ordered by `_id` descending, like the old aggregation.
 */
import type { Env } from "./env.ts";
import type { QueryParam, Row } from "./d1.ts";
import { exec, queryAll, queryOne } from "./d1.ts";
import type { Router } from "./router.ts";
import { findAcrossTenants, fanOut, fanOutWithTenant } from "./fanout.ts";
import {
  filtersFrom,
  intValue,
  jsonResponse,
  nonEmptyString,
  notFound,
  readJsonBody,
  stringValue,
} from "./http.ts";
import { withAuth } from "./require-auth.ts";
import { clampPage, clampPageSize, DEFAULT_PAGE_SIZE, paginate, sortByIdDesc } from "./pagination.ts";
import { likePattern, readIso, readText } from "./rows.ts";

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

export function mapDeviceTokenListItem(row: Row, userName: string): DeviceTokenListItem {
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

async function findDeviceToken(env: Env, deviceTokenId: string): Promise<{ databaseId: string; row: Row } | null> {
  const owner = await findAcrossTenants(env, (tenant) =>
    queryOne<Row>(env, tenant.databaseId, `SELECT ${DEVICE_TOKEN_COLUMNS} FROM device_tokens WHERE id = ?`, [
      deviceTokenId,
    ]),
  );
  if (owner === null) {
    return null;
  }
  return { databaseId: owner.tenant.databaseId, row: owner.value };
}

export function register(router: Router): void {
  router.post(
    "/api/device-tokens",
    withAuth(async (ctx) => {
      const body = await readJsonBody(ctx.request);
      const page = clampPage(intValue(body.page, 1));
      const pageSize = clampPageSize(intValue(body.pageSize, DEFAULT_PAGE_SIZE));
      const filters = filtersFrom(body);
      const search = nonEmptyString(filters.search);
      const platform = nonEmptyString(filters.platform);
      const user = nonEmptyString(filters.user);

      const entries = await fanOutWithTenant(ctx.env, async (tenant) => {
        const conditions: string[] = [];
        const params: QueryParam[] = [];
        if (search !== undefined) {
          conditions.push("(device LIKE ? ESCAPE '\\' OR token LIKE ? ESCAPE '\\')");
          params.push(likePattern(search), likePattern(search));
        }
        if (platform !== undefined) {
          conditions.push("platform = ?");
          params.push(platform);
        }
        if (user !== undefined) {
          conditions.push("user_id = ?");
          params.push(user);
        }
        const where = conditions.length > 0 ? ` WHERE ${conditions.join(" AND ")}` : "";
        const rows = await queryAll<Row>(
          ctx.env,
          tenant.databaseId,
          `SELECT ${DEVICE_TOKEN_COLUMNS} FROM device_tokens${where}`,
          params,
        );

        const users = await queryAll<Row>(ctx.env, tenant.databaseId, "SELECT id, name FROM users");
        const names = new Map(users.map((entry) => [readText(entry, "id"), readText(entry, "name")]));

        return rows.map((row) => {
          const name = names.get(readText(row, "user_id")) ?? "";
          return mapDeviceTokenListItem(row, name);
        });
      });

      const deviceTokens = sortByIdDesc(entries.map((entry) => entry.value));
      const result = paginate(deviceTokens, page, pageSize);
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
    withAuth(async (ctx) => {
      const rows = await fanOut(ctx.env, async (tenant) =>
        queryAll<Row>(ctx.env, tenant.databaseId, "SELECT DISTINCT platform FROM device_tokens ORDER BY platform ASC"),
      );
      const platforms = [...new Set(rows.map((row) => readText(row, "platform")))].filter(
        (platform) => platform.length > 0,
      );
      return jsonResponse(platforms.sort());
    }),
  );

  router.get(
    "/api/device-token/:deviceTokenId",
    withAuth(async (ctx) => {
      const deviceTokenId = ctx.params.deviceTokenId ?? "";
      const found = await findDeviceToken(ctx.env, deviceTokenId);
      if (found === null) {
        return notFound("Device token not found");
      }
      return jsonResponse(mapDeviceTokenDetail(found.row));
    }),
  );

  router.put(
    "/api/device-token/:deviceTokenId",
    withAuth(async (ctx) => {
      const deviceTokenId = ctx.params.deviceTokenId ?? "";
      const body = await readJsonBody(ctx.request);
      const found = await findDeviceToken(ctx.env, deviceTokenId);
      if (found === null) {
        return notFound("Device token not found");
      }

      const assignments: string[] = [];
      const params: QueryParam[] = [];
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

      await exec(
        ctx.env,
        found.databaseId,
        `UPDATE device_tokens SET ${assignments.join(", ")} WHERE id = ?`,
        [...params, deviceTokenId],
      );

      const updated = await queryOne<Row>(
        ctx.env,
        found.databaseId,
        `SELECT ${DEVICE_TOKEN_COLUMNS} FROM device_tokens WHERE id = ?`,
        [deviceTokenId],
      );
      if (updated === null) {
        return notFound("Device token not found");
      }
      return jsonResponse(mapDeviceTokenDetail(updated));
    }),
  );

  router.delete(
    "/api/device-token/:deviceTokenId",
    withAuth(async (ctx) => {
      const deviceTokenId = ctx.params.deviceTokenId ?? "";
      const found = await findDeviceToken(ctx.env, deviceTokenId);
      if (found === null) {
        return notFound("Device token not found");
      }
      await exec(ctx.env, found.databaseId, "DELETE FROM device_tokens WHERE id = ?", [deviceTokenId]);
      return jsonResponse({ success: true });
    }),
  );
}
