/**
 * /api/refresh-tokens and /api/refresh-token/<refreshTokenId>.
 *
 * Ported from admin/src/server/refresh-tokens.ts. The list joins the owner's
 * name ("Unknown User" when the user row is gone) and is ordered by `_id`
 * descending.
 */
import type { Env } from "./env.ts";
import type { QueryParam, Row } from "./d1.ts";
import { exec, queryAll, queryOne } from "./d1.ts";
import type { Router } from "./router.ts";
import { findAcrossTenants, fanOutWithTenant } from "./fanout.ts";
import { filtersFrom, intValue, jsonResponse, nonEmptyString, notFound, readJsonBody } from "./http.ts";
import { withAuth } from "./require-auth.ts";
import { clampPage, clampPageSize, DEFAULT_PAGE_SIZE, paginate, sortByIdDesc } from "./pagination.ts";
import { likePattern, readIso, readText } from "./rows.ts";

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

export function mapRefreshTokenListItem(row: Row, userName: string): RefreshTokenListItem {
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

async function findRefreshToken(env: Env, refreshTokenId: string): Promise<{ databaseId: string; row: Row } | null> {
  const owner = await findAcrossTenants(env, (tenant) =>
    queryOne<Row>(env, tenant.databaseId, `SELECT ${REFRESH_TOKEN_COLUMNS} FROM refresh_tokens WHERE id = ?`, [
      refreshTokenId,
    ]),
  );
  if (owner === null) {
    return null;
  }
  return { databaseId: owner.tenant.databaseId, row: owner.value };
}

export function register(router: Router): void {
  router.post(
    "/api/refresh-tokens",
    withAuth(async (ctx) => {
      const body = await readJsonBody(ctx.request);
      const page = clampPage(intValue(body.page, 1));
      const pageSize = clampPageSize(intValue(body.pageSize, DEFAULT_PAGE_SIZE));
      const filters = filtersFrom(body);
      const user = nonEmptyString(filters.user);
      const userAgent = nonEmptyString(filters.userAgent);

      const entries = await fanOutWithTenant(ctx.env, async (tenant) => {
        const conditions: string[] = [];
        const params: QueryParam[] = [];
        if (user !== undefined) {
          conditions.push("user_id = ?");
          params.push(user);
        }
        if (userAgent !== undefined) {
          conditions.push("user_agent LIKE ? ESCAPE '\\'");
          params.push(likePattern(userAgent));
        }
        const where = conditions.length > 0 ? ` WHERE ${conditions.join(" AND ")}` : "";
        const rows = await queryAll<Row>(
          ctx.env,
          tenant.databaseId,
          `SELECT ${REFRESH_TOKEN_COLUMNS} FROM refresh_tokens${where}`,
          params,
        );

        const users = await queryAll<Row>(ctx.env, tenant.databaseId, "SELECT id, name FROM users");
        const names = new Map(users.map((entry) => [readText(entry, "id"), readText(entry, "name")]));

        return rows.map((row) => mapRefreshTokenListItem(row, names.get(readText(row, "user_id")) ?? ""));
      });

      const refreshTokens = sortByIdDesc(entries.map((entry) => entry.value));
      const result = paginate(refreshTokens, page, pageSize);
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
    withAuth(async (ctx) => {
      const refreshTokenId = ctx.params.refreshTokenId ?? "";
      const found = await findRefreshToken(ctx.env, refreshTokenId);
      if (found === null) {
        return notFound("Not found");
      }
      return jsonResponse(mapRefreshTokenDetail(found.row));
    }),
  );

  router.delete(
    "/api/refresh-token/:refreshTokenId",
    withAuth(async (ctx) => {
      const refreshTokenId = ctx.params.refreshTokenId ?? "";
      const found = await findRefreshToken(ctx.env, refreshTokenId);
      if (found === null) {
        return notFound("Refresh token not found");
      }
      await exec(ctx.env, found.databaseId, "DELETE FROM refresh_tokens WHERE id = ?", [refreshTokenId]);
      return jsonResponse({ success: true });
    }),
  );
}
