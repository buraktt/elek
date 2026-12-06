/**
 * /api/followings and /api/following/<followingId>.
 *
 * Ported from admin/src/server/followings.ts. The list joins the follower's
 * name from `users` and falls back to the user id, like the old `$ifNull`.
 * The followings table has no `updated_at` column, so updates do not touch one.
 */
import type { Param, Row } from "./d1.ts";
import { exec, queryAll, queryOne } from "./d1.ts";
import type { Router } from "./router.ts";
import { filtersFrom, intValue, jsonResponse, nonEmptyString, notFound, readJsonBody, stringValue } from "./http.ts";
import { withPermission } from "./require-auth.ts";
import { clampPage, clampPageSize, DEFAULT_PAGE_SIZE, pageOf, pageOffset } from "./pagination.ts";
import { likePattern, readIsoOrNow, readText } from "./rows.ts";
import type { Env } from "./env.ts";

const FOLLOWING_COLUMNS = "id, user_id, type, parent_id, created_at";

export interface FollowingListItem {
  _id: string;
  user: string;
  userName: string;
  type: string;
  parent: string;
  createdAt: string;
}

export interface FollowingDetail {
  _id: string;
  user: string;
  type: string;
  parent: string;
  createdAt: string;
}

export function mapFollowingListItem(row: Row): FollowingListItem {
  return {
    _id: readText(row, "id"),
    user: readText(row, "user_id"),
    userName: readText(row, "user_name"),
    type: readText(row, "type") || "question",
    parent: readText(row, "parent_id"),
    createdAt: readIsoOrNow(row, "created_at"),
  };
}

export function mapFollowingDetail(row: Row): FollowingDetail {
  return {
    _id: readText(row, "id"),
    user: readText(row, "user_id"),
    type: readText(row, "type") || "question",
    parent: readText(row, "parent_id"),
    createdAt: readIsoOrNow(row, "created_at"),
  };
}

async function findFollowing(env: Env, followingId: string): Promise<Row | null> {
  return queryOne<Row>(env, `SELECT ${FOLLOWING_COLUMNS} FROM followings WHERE id = ?`, [followingId]);
}

export function register(router: Router): void {
  router.post(
    "/api/followings",
    withPermission("followings.read", async (ctx) => {
      const body = await readJsonBody(ctx.request);
      const page = clampPage(intValue(body.page, 1));
      const pageSize = clampPageSize(intValue(body.pageSize, DEFAULT_PAGE_SIZE));
      const filters = filtersFrom(body);
      const search = nonEmptyString(filters.search);
      const type = nonEmptyString(filters.type);
      const user = nonEmptyString(filters.user);

      const conditions: string[] = [];
      const params: Param[] = [];
      if (type !== undefined && type !== "all") {
        conditions.push("f.type = ?");
        params.push(type);
      }
      if (user !== undefined) {
        conditions.push("f.user_id = ?");
        params.push(user);
      }
      if (search !== undefined) {
        conditions.push(
          "(f.user_id LIKE ? ESCAPE '\\' OR f.parent_id LIKE ? ESCAPE '\\' OR COALESCE(NULLIF(u.name, ''), f.user_id) LIKE ? ESCAPE '\\')",
        );
        const pattern = likePattern(search);
        params.push(pattern, pattern, pattern);
      }
      const where = conditions.length > 0 ? ` WHERE ${conditions.join(" AND ")}` : "";
      const from = "FROM followings f LEFT JOIN users u ON u.id = f.user_id";

      const counted = await queryOne<{ total: number }>(ctx.env, `SELECT COUNT(*) AS total ${from}${where}`, params);
      const rows = await queryAll(
        ctx.env,
        `SELECT f.id, f.user_id, f.type, f.parent_id, f.created_at, COALESCE(NULLIF(u.name, ''), f.user_id) AS user_name
         ${from}${where}
         ORDER BY f.id DESC LIMIT ? OFFSET ?`,
        [...params, pageSize, pageOffset(page, pageSize)],
      );

      const result = pageOf(rows.map(mapFollowingListItem), counted?.total ?? 0, page, pageSize);
      return jsonResponse({
        followings: result.items,
        total: result.total,
        page: result.page,
        pageSize: result.pageSize,
        totalPages: result.totalPages,
      });
    }),
  );

  router.get(
    "/api/following/:followingId",
    withPermission("followings.read", async (ctx) => {
      const followingId = ctx.params.followingId ?? "";
      const found = await findFollowing(ctx.env, followingId);
      if (found === null) {
        return notFound("Following not found");
      }
      return jsonResponse(mapFollowingDetail(found));
    }),
  );

  router.put(
    "/api/following/:followingId",
    withPermission("followings.write", async (ctx) => {
      const followingId = ctx.params.followingId ?? "";
      const body = await readJsonBody(ctx.request);
      const found = await findFollowing(ctx.env, followingId);
      if (found === null) {
        return notFound("Following not found");
      }

      const assignments: string[] = [];
      const params: Param[] = [];
      const user = stringValue(body.user);
      if (user !== undefined) {
        assignments.push("user_id = ?");
        params.push(user);
      }
      const type = stringValue(body.type);
      if (type !== undefined) {
        assignments.push("type = ?");
        params.push(type);
      }
      const parent = stringValue(body.parent);
      if (parent !== undefined) {
        assignments.push("parent_id = ?");
        params.push(parent);
      }

      if (assignments.length > 0) {
        await exec(ctx.env, `UPDATE followings SET ${assignments.join(", ")} WHERE id = ?`, [...params, followingId]);
      }

      const updated = await findFollowing(ctx.env, followingId);
      if (updated === null) {
        return notFound("Following not found");
      }
      return jsonResponse(mapFollowingDetail(updated));
    }),
  );

  router.delete(
    "/api/following/:followingId",
    withPermission("followings.write", async (ctx) => {
      const followingId = ctx.params.followingId ?? "";
      const found = await findFollowing(ctx.env, followingId);
      if (found === null) {
        return notFound("Following not found");
      }
      await exec(ctx.env, "DELETE FROM followings WHERE id = ?", [followingId]);
      return jsonResponse({ success: true });
    }),
  );
}
