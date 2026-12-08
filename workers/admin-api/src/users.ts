/**
 * /api/users, /api/users/search, /api/users/roles, /api/user/<id>,
 * /api/user/<id>/identities.
 *
 * Ported from admin/src/server/users.ts and admin/src/routes/api/users*.
 *
 * Users live in one table in DATA_DB, so the list and the search are single
 * SQL queries. Roles used to be an array on the Mongo user document; they now
 * come from the control-plane `admin_users` row whose email matches the user's
 * `email` identity (empty array when there is none). The role filter is turned
 * into the matching email list up front so paging stays in SQL.
 *
 * `DELETE /api/user/<id>` removes the user and everything the user owns, the
 * same rows `deleteUserRows` removes for the app's own `deleteAccount`
 * (workers/api/src/data/users.ts). Keep the two lists equal. Unlike
 * `deleteAccount` it does not delete bucket objects or revoke Sign in with
 * Apple: this Worker has no access to either.
 */
import type { Env } from "./env.ts";
import type { Param, Row } from "./d1.ts";
import { controlQueryAll, exec, queryAll, queryOne } from "./d1.ts";
import type { Router } from "./router.ts";
import {
  booleanFilter,
  booleanValue,
  filtersFrom,
  intValue,
  jsonResponse,
  nonEmptyString,
  notFound,
  readJsonBody,
  stringValue,
} from "./http.ts";
import { ROLES } from "./permissions.ts";
import { withPermission } from "./require-auth.ts";
import { clampPage, clampPageSize, DEFAULT_PAGE_SIZE, pageOf, pageOffset } from "./pagination.ts";
import type { Paginated } from "./pagination.ts";
import {
  likePattern,
  millisecondsFrom,
  readBool,
  readIso,
  readIsoOrNow,
  readJsonArray,
  readNullableInt,
  readText,
} from "./rows.ts";

const USER_COLUMNS =
  "id, name, birthdate, is_active, categories, likes, dislikes, comments, created_at, updated_at, profile_image, is_profile_image_safe, " +
  "(SELECT COUNT(*) FROM votes v WHERE v.user_id = users.id AND v.choice_id IS NOT NULL AND v.choice_id <> '') AS votes, " +
  "(SELECT COUNT(*) FROM votes v WHERE v.user_id = users.id AND (v.choice_id IS NULL OR v.choice_id = '')) AS skips";

export interface UserListItem {
  _id: string;
  name: string;
  roles: string[];
  isActive: boolean;
  createdAt?: string;
  profileImage?: string;
}

export interface UserDetail {
  _id: string;
  name: string;
  birthdate?: string;
  isActive: boolean;
  isProfileImageSafe: boolean;
  profileImage?: string;
  votes: number;
  skips: number;
  likes: number;
  dislikes: number;
  categories: string[];
  createdAt: string;
  updatedAt: string;
}

export interface UserSearchResult {
  _id: string;
  name: string;
}

export function mapUserListItem(row: Row, roles: string[]): UserListItem {
  const profileImage = readText(row, "profile_image");
  const createdAt = readIso(row, "created_at");
  return {
    _id: readText(row, "id"),
    name: readText(row, "name"),
    roles,
    isActive: readBool(row, "is_active", true),
    ...(createdAt === undefined ? {} : { createdAt }),
    ...(profileImage.length === 0 ? {} : { profileImage }),
  };
}

/**
 * `votes` and `skips` were counters on the Mongo user document. The Go API
 * maintained them on the first answer (not when a choice changed), which is
 * exactly the number of this user's vote rows with and without a choice.
 */
export function mapUserDetail(row: Row): UserDetail {
  const birthdate = readIso(row, "birthdate");
  const profileImage = readText(row, "profile_image");
  return {
    _id: readText(row, "id"),
    name: readText(row, "name"),
    ...(birthdate === undefined ? {} : { birthdate }),
    isActive: readBool(row, "is_active", true),
    isProfileImageSafe: readBool(row, "is_profile_image_safe", true),
    ...(profileImage.length === 0 ? {} : { profileImage }),
    votes: readNullableInt(row, "votes") ?? 0,
    skips: readNullableInt(row, "skips") ?? 0,
    likes: readNullableInt(row, "likes") ?? 0,
    dislikes: readNullableInt(row, "dislikes") ?? 0,
    categories: readJsonArray<string>(row, "categories"),
    createdAt: readIsoOrNow(row, "created_at"),
    updatedAt: readIsoOrNow(row, "updated_at"),
  };
}

/** Roles of every control-plane admin, keyed by lowercased email. */
async function adminRolesByEmail(env: Env): Promise<Map<string, string[]>> {
  const rows = await controlQueryAll<{ email: string; roles: string }>(env, "SELECT email, roles FROM admin_users");
  const map = new Map<string, string[]>();
  for (const row of rows) {
    let roles: string[] = [];
    try {
      const parsed: unknown = JSON.parse(row.roles);
      roles = Array.isArray(parsed) ? parsed.filter((role): role is string => typeof role === "string") : [];
    } catch {
      roles = [];
    }
    map.set(row.email.toLowerCase(), roles);
  }
  return map;
}

export interface IdentityItem {
  _id: string;
  provider: string;
  identity: string;
  user: string;
  userName?: string;
  data?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export function mapIdentity(row: Row): IdentityItem {
  const data = readText(row, "data");
  const item: IdentityItem = {
    _id: readText(row, "id"),
    provider: readText(row, "provider"),
    identity: readText(row, "identity"),
    user: readText(row, "user_id"),
    createdAt: readIsoOrNow(row, "created_at"),
    updatedAt: readIsoOrNow(row, "updated_at"),
  };
  if (data.length > 0 && data !== "{}") {
    try {
      const parsed: unknown = JSON.parse(data);
      if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
        // The Apple refresh token is a credential (it revokes the Sign in with Apple
        // grant); admins see that one exists, never its value.
        const { appleRefreshToken, ...visible } = parsed as Record<string, unknown>;
        item.data = appleRefreshToken === undefined ? visible : { ...visible, appleRefreshToken: "[stored]" };
      }
    } catch {
      item.data = undefined;
    }
  }
  return item;
}

async function findUser(env: Env, userId: string): Promise<Row | null> {
  return queryOne<Row>(env, `SELECT ${USER_COLUMNS} FROM users WHERE id = ?`, [userId]);
}

/**
 * Delete a user and every row that belongs to the user in one D1 batch (a
 * transaction). Chats and messages of other participants are kept; only the
 * messages the user sent are removed, as in the API Worker.
 */
export async function deleteUserRows(env: Env, userId: string): Promise<void> {
  const owned: ReadonlyArray<readonly [table: string, column: string]> = [
    ["messages", "sender_id"],
    ["comments", "created_by"],
    ["votes", "user_id"],
    ["reactions", "user_id"],
    ["followings", "user_id"],
    ["blocked_users", "user_id"],
    ["badges", "user_id"],
    ["images", "created_by"],
    ["device_tokens", "user_id"],
    ["refresh_tokens", "user_id"],
    ["identities", "user_id"],
  ];
  const statements = owned.map(([table, column]) =>
    env.DATA_DB.prepare(`DELETE FROM ${table} WHERE ${column} = ?`).bind(userId),
  );
  statements.push(
    env.DATA_DB.prepare("DELETE FROM followings WHERE parent_id = ?").bind(userId),
    env.DATA_DB.prepare("DELETE FROM blocked_users WHERE blocked_user_id = ?").bind(userId),
    env.DATA_DB
      .prepare(
        "DELETE FROM feed_items WHERE EXISTS " +
          "(SELECT 1 FROM json_each(feed_items.users) WHERE json_each.value = ?)",
      )
      .bind(userId),
    env.DATA_DB.prepare("DELETE FROM users WHERE id = ?").bind(userId),
  );
  await env.DATA_DB.batch(statements);
}

async function updateUser(
  env: Env,
  userId: string,
  updates: { name?: string; birthdate?: number | null; isActive?: boolean; isProfileImageSafe?: boolean },
): Promise<Row | null> {
  const existing = await findUser(env, userId);
  if (existing === null) {
    return null;
  }

  const assignments: string[] = [];
  const params: Param[] = [];
  if (updates.name !== undefined) {
    assignments.push("name = ?");
    params.push(updates.name);
  }
  if (updates.birthdate !== undefined) {
    assignments.push("birthdate = ?");
    params.push(updates.birthdate);
  }
  if (updates.isActive !== undefined) {
    assignments.push("is_active = ?");
    params.push(updates.isActive ? 1 : 0);
  }
  if (updates.isProfileImageSafe !== undefined) {
    assignments.push("is_profile_image_safe = ?");
    params.push(updates.isProfileImageSafe ? 1 : 0);
  }
  assignments.push("updated_at = ?");
  params.push(Date.now());

  await exec(env, `UPDATE users SET ${assignments.join(", ")} WHERE id = ?`, [...params, userId]);
  return findUser(env, userId);
}

function pageResponse(pagination: Paginated<UserListItem>): Record<string, unknown> {
  return {
    users: pagination.items,
    total: pagination.total,
    page: pagination.page,
    pageSize: pagination.pageSize,
    totalPages: pagination.totalPages,
  };
}

export function register(router: Router): void {
  router.post(
    "/api/users",
    withPermission("users.read", async (ctx) => {
      const body = await readJsonBody(ctx.request);
      const page = clampPage(intValue(body.page, 1));
      const pageSize = clampPageSize(intValue(body.pageSize, DEFAULT_PAGE_SIZE));
      const filters = filtersFrom(body);
      const search = nonEmptyString(filters.search);
      const isActive = booleanFilter(filters.isActive);
      const role = nonEmptyString(filters.role);

      const rolesByEmail = await adminRolesByEmail(ctx.env);

      const conditions: string[] = [];
      const params: Param[] = [];
      if (search !== undefined) {
        conditions.push("u.name LIKE ? ESCAPE '\\'");
        params.push(likePattern(search));
      }
      if (isActive !== undefined) {
        conditions.push("u.is_active = ?");
        params.push(isActive ? 1 : 0);
      }
      if (role !== undefined && role !== "all") {
        const emails = [...rolesByEmail.entries()]
          .filter(([, roles]) => roles.includes(role))
          .map(([email]) => email);
        if (emails.length === 0) {
          return jsonResponse(pageResponse(pageOf<UserListItem>([], 0, page, pageSize)));
        }
        conditions.push(`LOWER(e.identity) IN (${emails.map(() => "?").join(", ")})`);
        params.push(...emails);
      }
      const where = conditions.length > 0 ? ` WHERE ${conditions.join(" AND ")}` : "";
      const from = "FROM users u LEFT JOIN identities e ON e.user_id = u.id AND e.provider = 'email'";

      const counted = await queryOne<{ total: number }>(ctx.env, `SELECT COUNT(*) AS total ${from}${where}`, params);
      const rows = await queryAll(
        ctx.env,
        `SELECT u.id, u.name, u.is_active, u.created_at, u.profile_image, e.identity AS email
         ${from}${where}
         ORDER BY u.id DESC LIMIT ? OFFSET ?`,
        [...params, pageSize, pageOffset(page, pageSize)],
      );

      const items = rows.map((row) => {
        const email = readText(row, "email").toLowerCase();
        return mapUserListItem(row, rolesByEmail.get(email) ?? []);
      });
      return jsonResponse(pageResponse(pageOf(items, counted?.total ?? 0, page, pageSize)));
    }),
  );

  router.get(
    "/api/users/search",
    withPermission("users.read", async (ctx) => {
      const query = ctx.url.searchParams.get("q") ?? "";
      const limit = Math.max(1, intValue(ctx.url.searchParams.get("limit"), 10));

      const rows =
        query.length > 0
          ? await queryAll<{ id: string; name: string }>(
              ctx.env,
              "SELECT id, name FROM users WHERE name LIKE ? ESCAPE '\\' OR id LIKE ? ESCAPE '\\' ORDER BY id DESC LIMIT ?",
              [likePattern(query), likePattern(query), limit],
            )
          : await queryAll<{ id: string; name: string }>(
              ctx.env,
              "SELECT id, name FROM users ORDER BY id DESC LIMIT ?",
              [limit],
            );

      const results: UserSearchResult[] = rows.map((row) => ({
        _id: String(row.id),
        name: String(row.name ?? "") || String(row.id),
      }));
      return jsonResponse(results);
    }),
  );

  // The role filter offers the role catalog, not the roles in use: the filter
  // then also finds accounts that hold no row with that role yet.
  router.get(
    "/api/users/roles",
    withPermission("users.read", async () =>
      jsonResponse(ROLES.map((role) => role.key)),
    ),
  );

  router.get(
    "/api/user/:userId",
    withPermission("users.read", async (ctx) => {
      const userId = ctx.params.userId ?? "";
      const row = await findUser(ctx.env, userId);
      if (row === null) {
        return notFound("User not found");
      }
      return jsonResponse(mapUserDetail(row));
    }),
  );

  router.put(
    "/api/user/:userId",
    withPermission("users.write", async (ctx) => {
      const userId = ctx.params.userId ?? "";
      const body = await readJsonBody(ctx.request);

      const name = stringValue(body.name);
      const isActive = booleanValue(body.isActive);
      const isProfileImageSafe = booleanValue(body.isProfileImageSafe);
      const birthdateRaw = body.birthdate;
      const birthdate =
        birthdateRaw === undefined
          ? undefined
          : birthdateRaw === null || birthdateRaw === ""
            ? null
            : millisecondsFrom(birthdateRaw);

      const updated = await updateUser(ctx.env, userId, {
        ...(name === undefined ? {} : { name }),
        ...(birthdate === undefined ? {} : { birthdate }),
        ...(isActive === undefined ? {} : { isActive }),
        ...(isProfileImageSafe === undefined ? {} : { isProfileImageSafe }),
      });
      if (updated === null) {
        return notFound("User not found");
      }
      return jsonResponse(mapUserDetail(updated));
    }),
  );

  router.delete(
    "/api/user/:userId",
    withPermission("users.delete", async (ctx) => {
      const userId = ctx.params.userId ?? "";
      const found = await findUser(ctx.env, userId);
      if (found === null) {
        return notFound("User not found");
      }
      await deleteUserRows(ctx.env, userId);
      return jsonResponse({ success: true });
    }),
  );

  router.get(
    "/api/user/:userId/identities",
    withPermission("identities.read", async (ctx) => {
      const userId = ctx.params.userId ?? "";
      const rows = await queryAll(
        ctx.env,
        "SELECT id, provider, identity, user_id, data, created_at, updated_at FROM identities WHERE user_id = ? ORDER BY created_at DESC, id DESC",
        [userId],
      );
      return jsonResponse(rows.map(mapIdentity));
    }),
  );
}
