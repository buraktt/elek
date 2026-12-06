/**
 * /api/refresh-tokens and /api/refresh-token/<refreshTokenId>.
 *
 * Ported from admin/src/server/refresh-tokens.ts. The list joins the owner's
 * name from `users` ("Unknown User" when the user row is gone), filters, orders
 * by `_id` descending and pages in SQL.
 */
import type { Param, Row } from "./d1.ts";
import { exec, queryAll, queryOne } from "./d1.ts";
import type { Router } from "./router.ts";
import { filtersFrom, intValue, jsonResponse, nonEmptyString, notFound, readJsonBody } from "./http.ts";
import { withPermission } from "./require-auth.ts";
import { clampPage, clampPageSize, DEFAULT_PAGE_SIZE, pageOf, pageOffset } from "./pagination.ts";
import { likePattern, readIso, readText } from "./rows.ts";
import type { Env } from "./env.ts";

const REFRESH_TOKEN_COLUMNS = "id, user_id, user_agent, created_at";

export interface RefreshTokenListItem {
  _id: string;
  user: string;
  userName: string;
  userAgent: string;
  createdAt: string;
}

export interface RefreshTokenDetail {
  _id: string;
  user: string;
  userAgent: string;
  createdAt: string;
}

export function mapRefreshTokenListItem(row: Row): RefreshTokenListItem {
  const userName = readText(row, "user_name");
  return {
    _id: readText(row, "id"),
    user: readText(row, "user_id"),
    userName: userName.length > 0 ? userName : "Unknown User",
    userAgent: readText(row, "user_agent"),
    createdAt: readIso(row, "created_at") ?? "",
  };
}

export function mapRefreshTokenDetail(row: Row): RefreshTokenDetail {
  return {
    _id: readText(row, "id"),
    user: readText(row, "user_id"),
    userAgent: readText(row, "user_agent"),
    createdAt: readIso(row, "created_at") ?? "",
  };
}

async function findRefreshToken(env: Env, refreshTokenId: string): Promise<Row | null> {
  return queryOne<Row>(env, `SELECT ${REFRESH_TOKEN_COLUMNS} FROM refresh_tokens WHERE id = ?`, [refreshTokenId]);
}

export function register(router: Router): void {
  router.post(
    "/api/refresh-tokens",
    withPermission("refresh-tokens.read", async (ctx) => {
      const body = await readJsonBody(ctx.request);
      const page = clampPage(intValue(body.page, 1));
      const pageSize = clampPageSize(intValue(body.pageSize, DEFAULT_PAGE_SIZE));
      const filters = filtersFrom(body);
      const user = nonEmptyString(filters.user);
      const userAgent = nonEmptyString(filters.userAgent);

      const conditions: string[] = [];
      const params: Param[] = [];
      if (user !== undefined) {
        conditions.push("r.user_id = ?");
        params.push(user);
      }
      if (userAgent !== undefined) {
        conditions.push("r.user_agent LIKE ? ESCAPE '\\'");
        params.push(likePattern(userAgent));
      }
      const where = conditions.length > 0 ? ` WHERE ${conditions.join(" AND ")}` : "";
      const from = "FROM refresh_tokens r LEFT JOIN users u ON u.id = r.user_id";

      const counted = await queryOne<{ total: number }>(ctx.env, `SELECT COUNT(*) AS total ${from}${where}`, params);
      const rows = await queryAll(
        ctx.env,
        `SELECT r.id, r.user_id, r.user_agent, r.created_at, u.name AS user_name
         ${from}${where}
         ORDER BY r.id DESC LIMIT ? OFFSET ?`,
        [...params, pageSize, pageOffset(page, pageSize)],
      );

      const result = pageOf(rows.map(mapRefreshTokenListItem), counted?.total ?? 0, page, pageSize);
      return jsonResponse({
        refreshTokens: result.items,
        total: result.total,
        page: result.page,
        pageSize: result.pageSize,
        totalPages: result.totalPages,
      });
    }),
  );

  router.get(
    "/api/refresh-token/:refreshTokenId",
    withPermission("refresh-tokens.read", async (ctx) => {
      const refreshTokenId = ctx.params.refreshTokenId ?? "";
      const found = await findRefreshToken(ctx.env, refreshTokenId);
      if (found === null) {
        return notFound("Not found");
      }
      return jsonResponse(mapRefreshTokenDetail(found));
    }),
  );

  router.delete(
    "/api/refresh-token/:refreshTokenId",
    withPermission("refresh-tokens.delete", async (ctx) => {
      const refreshTokenId = ctx.params.refreshTokenId ?? "";
      const found = await findRefreshToken(ctx.env, refreshTokenId);
      if (found === null) {
        return notFound("Refresh token not found");
      }
      await exec(ctx.env, "DELETE FROM refresh_tokens WHERE id = ?", [refreshTokenId]);
      return jsonResponse({ success: true });
    }),
  );
}
