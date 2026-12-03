/**
 * /api/followings and /api/following/<followingId>.
 *
 * Ported from admin/src/server/followings.ts. The list joins the follower's
 * name from the tenant's `users` table and falls back to the user id, like the
 * `$ifNull` in the old aggregation. The tenant schema has no `updated_at`
 * column on followings, so updates do not touch one.
 */
import type { Env } from "./env.ts";
import type { QueryParam, Row } from "./d1.ts";
import { exec, queryAll, queryOne } from "./d1.ts";
import type { Router } from "./router.ts";
import { findAcrossTenants, fanOutWithTenant } from "./fanout.ts";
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
import { readIsoOrNow, readText } from "./rows.ts";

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

export function mapFollowingListItem(row: Row, userName: string): FollowingListItem {
  return {
    _id: readText(row, "id"),
    user: readText(row, "user_id"),
    userName,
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

async function findFollowing(env: Env, followingId: string): Promise<{ databaseId: string; row: Row } | null> {
  const owner = await findAcrossTenants(env, (tenant) =>
    queryOne<Row>(env, tenant.databaseId, `SELECT ${FOLLOWING_COLUMNS} FROM followings WHERE id = ?`, [
      followingId,
    ]),
  );
  if (owner === null) {
    return null;
  }
  return { databaseId: owner.tenant.databaseId, row: owner.value };
}

export function register(router: Router): void {
  router.post(
    "/api/followings",
    withAuth(async (ctx) => {
      const body = await readJsonBody(ctx.request);
      const page = clampPage(intValue(body.page, 1));
      const pageSize = clampPageSize(intValue(body.pageSize, DEFAULT_PAGE_SIZE));
      const filters = filtersFrom(body);
      const search = nonEmptyString(filters.search)?.toLowerCase();
      const type = nonEmptyString(filters.type);
      const user = nonEmptyString(filters.user);

      const entries = await fanOutWithTenant(ctx.env, async (tenant) => {
        const conditions: string[] = [];
        const params: QueryParam[] = [];
        if (type !== undefined && type !== "all") {
          conditions.push("type = ?");
          params.push(type);
        }
        if (user !== undefined) {
          conditions.push("user_id = ?");
          params.push(user);
        }
        const where = conditions.length > 0 ? ` WHERE ${conditions.join(" AND ")}` : "";
        const rows = await queryAll<Row>(
          ctx.env,
          tenant.databaseId,
          `SELECT ${FOLLOWING_COLUMNS} FROM followings${where}`,
          params,
        );

        const users = await queryAll<Row>(ctx.env, tenant.databaseId, "SELECT id, name FROM users");
        const names = new Map(users.map((entry) => [readText(entry, "id"), readText(entry, "name")]));

        return rows.map((row) => {
          const userId = readText(row, "user_id");
          const name = names.get(userId);
          return mapFollowingListItem(row, name !== undefined && name.length > 0 ? name : userId);
        });
      });

      const followings = entries
        .map((entry) => entry.value)
        .filter((following) => {
          if (search === undefined) {
            return true;
          }
          return (
            following.user.toLowerCase().includes(search) ||
            following.parent.toLowerCase().includes(search) ||
            following.userName.toLowerCase().includes(search)
          );
        });

      const sorted = sortByIdDesc(followings);
      const result = paginate(sorted, page, pageSize);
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
    withAuth(async (ctx) => {
      const followingId = ctx.params.followingId ?? "";
      const found = await findFollowing(ctx.env, followingId);
      if (found === null) {
        return notFound("Following not found");
      }
      return jsonResponse(mapFollowingDetail(found.row));
    }),
  );

  router.put(
    "/api/following/:followingId",
    withAuth(async (ctx) => {
      const followingId = ctx.params.followingId ?? "";
      const body = await readJsonBody(ctx.request);
      const found = await findFollowing(ctx.env, followingId);
      if (found === null) {
        return notFound("Following not found");
      }

      const assignments: string[] = [];
      const params: QueryParam[] = [];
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
        await exec(
          ctx.env,
          found.databaseId,
          `UPDATE followings SET ${assignments.join(", ")} WHERE id = ?`,
          [...params, followingId],
        );
      }

      const updated = await queryOne<Row>(
        ctx.env,
        found.databaseId,
        `SELECT ${FOLLOWING_COLUMNS} FROM followings WHERE id = ?`,
        [followingId],
      );
      if (updated === null) {
        return notFound("Following not found");
      }
      return jsonResponse(mapFollowingDetail(updated));
    }),
  );

  router.delete(
    "/api/following/:followingId",
    withAuth(async (ctx) => {
      const followingId = ctx.params.followingId ?? "";
      const found = await findFollowing(ctx.env, followingId);
      if (found === null) {
        return notFound("Following not found");
      }
      await exec(ctx.env, found.databaseId, "DELETE FROM followings WHERE id = ?", [followingId]);
      return jsonResponse({ success: true });
    }),
  );
}
