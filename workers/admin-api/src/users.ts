/**
 * /api/users, /api/users/search, /api/users/roles, /api/user/<id>,
 * /api/user/<id>/identities.
 *
 * Ported from admin/src/server/users.ts and admin/src/routes/api/users*.
 *
 * Product users live in one database per user, so the list and the search fan
 * out over every tenant and merge in memory. Roles used to be an array on the
 * Mongo user document; the tenant schema has no `roles` column, so a user's
 * roles now come from the control-plane `admin_users` row whose email matches
 * the user's `email` identity (empty array when there is none).
 */
import type { Env } from "./env.ts";
import type { QueryParam, Row } from "./d1.ts";
import { controlQueryAll, exec, queryAll, queryOne } from "./d1.ts";
import type { Router } from "./router.ts";
import { findAcrossTenants, fanOutWithTenant } from "./fanout.ts";
import type { Tenant } from "./registry.ts";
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
import { withAuth } from "./require-auth.ts";
import { clampPage, clampPageSize, DEFAULT_PAGE_SIZE, paginate, sortByIdDesc } from "./pagination.ts";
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
import type { Paginated } from "./pagination.ts";

const USER_COLUMNS =
  "id, name, birthdate, is_active, categories, likes, dislikes, comments, created_at, updated_at, profile_image, is_profile_image_safe";

export interface UserRow {
  id: string;
  name: string;
  birthdate: number | null;
  is_active: number;
  categories: string;
  likes: number;
  dislikes: number;
  comments: number;
  created_at: number;
  updated_at: number;
  profile_image: string;
  is_profile_image_safe: number;
}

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
 * `votes` and `skips` were counters on the Mongo user document; the tenant
 * schema has no such columns, so they report 0. Everything else maps 1:1.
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
    votes: 0,
    skips: 0,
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

interface UserWithRoles {
  row: UserRow;
  roles: string[];
}

/** Users of one tenant plus their roles, resolved through the email identity. */
async function loadUsersWithRoles(env: Env, tenant: Tenant, rolesByEmail: Map<string, string[]>): Promise<UserWithRoles[]> {
  const [users, identities] = await Promise.all([
    queryAll<UserRow>(env, tenant.databaseId, `SELECT ${USER_COLUMNS} FROM users`),
    queryAll<{ user_id: string; identity: string }>(
      env,
      tenant.databaseId,
      "SELECT user_id, identity FROM identities WHERE provider = 'email'",
    ),
  ]);

  const emailByUser = new Map<string, string>();
  for (const identity of identities) {
    emailByUser.set(String(identity.user_id), String(identity.identity).toLowerCase());
  }

  return users.map((row) => {
    const email = emailByUser.get(String(row.id));
    const roles = email === undefined ? [] : (rolesByEmail.get(email) ?? []);
    return { row, roles };
  });
}

interface IdentityRow {
  id: string;
  provider: string;
  identity: string;
  user_id: string;
  data: string;
  created_at: number;
  updated_at: number;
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
        item.data = parsed as Record<string, unknown>;
      }
    } catch {
      item.data = undefined;
    }
  }
  return item;
}

/**
 * Admin writes to a product user are tenant-owned. The user id is the tenant's
 * user, so the row exists in at most one tenant database.
 */
async function updateUserInOwningTenant(
  env: Env,
  userId: string,
  updates: { name?: string; birthdate?: number | null; isActive?: boolean; isProfileImageSafe?: boolean },
): Promise<UserRow | null> {
  const owner = await findAcrossTenants(env, (tenant) =>
    queryOne<UserRow>(env, tenant.databaseId, `SELECT ${USER_COLUMNS} FROM users WHERE id = ?`, [userId]),
  );
  if (owner === null) {
    return null;
  }

  const assignments: string[] = [];
  const params: QueryParam[] = [];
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

  await exec(env, owner.tenant.databaseId, `UPDATE users SET ${assignments.join(", ")} WHERE id = ?`, [
    ...params,
    userId,
  ]);

  return queryOne<UserRow>(env, owner.tenant.databaseId, `SELECT ${USER_COLUMNS} FROM users WHERE id = ?`, [
    userId,
  ]);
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
    withAuth(async (ctx) => {
      const body = await readJsonBody(ctx.request);
      const page = clampPage(intValue(body.page, 1));
      const pageSize = clampPageSize(intValue(body.pageSize, DEFAULT_PAGE_SIZE));
      const filters = filtersFrom(body);
      const search = nonEmptyString(filters.search);
      const isActive = booleanFilter(filters.isActive);
      const role = nonEmptyString(filters.role);

      const rolesByEmail = await adminRolesByEmail(ctx.env);
      const entries = await fanOutWithTenant(ctx.env, async (tenant) =>
        loadUsersWithRoles(ctx.env, tenant, rolesByEmail),
      );

      let users = entries
        .map((entry) => mapUserListItem(entry.value.row as unknown as Row, entry.value.roles))
        .filter((user) => {
          if (search !== undefined && !user.name.toLowerCase().includes(search.toLowerCase())) {
            return false;
          }
          if (isActive !== undefined && user.isActive !== isActive) {
            return false;
          }
          if (role !== undefined && role !== "all" && !user.roles.includes(role)) {
            return false;
          }
          return true;
        });

      users = sortByIdDesc(users);
      return jsonResponse(pageResponse(paginate(users, page, pageSize)));
    }),
  );

  router.get(
    "/api/users/search",
    withAuth(async (ctx) => {
      const query = ctx.url.searchParams.get("q") ?? "";
      const limit = Math.max(1, intValue(ctx.url.searchParams.get("limit"), 10));

      const tenants = await fanOutWithTenant(ctx.env, async (tenant) => {
        const sql =
          query.length > 0
            ? "SELECT id, name FROM users WHERE name LIKE ? ESCAPE '\\' OR id LIKE ? ESCAPE '\\'"
            : "SELECT id, name FROM users";
        const params: QueryParam[] = query.length > 0 ? [likePattern(query), likePattern(query)] : [];
        return queryAll<{ id: string; name: string }>(ctx.env, tenant.databaseId, sql, params);
      });

      const results: UserSearchResult[] = tenants.map((entry) => ({
        _id: String(entry.value.id),
        name: readText(entry.value as unknown as Row, "name") || String(entry.value.id),
      }));

      const sorted = sortByIdDesc(results).slice(0, limit);
      return jsonResponse(sorted);
    }),
  );

  router.get(
    "/api/users/roles",
    withAuth(async (ctx) => {
      const rows = await controlQueryAll<{ roles: string }>(ctx.env, "SELECT roles FROM admin_users");
      const roles = new Set<string>();
      for (const row of rows) {
        try {
          const parsed: unknown = JSON.parse(row.roles);
          if (Array.isArray(parsed)) {
            for (const role of parsed) {
              if (typeof role === "string" && role.length > 0) {
                roles.add(role);
              }
            }
          }
        } catch {
          continue;
        }
      }
      return jsonResponse([...roles].sort());
    }),
  );

  router.get(
    "/api/user/:userId",
    withAuth(async (ctx) => {
      const userId = ctx.params.userId ?? "";
      const owner = await findAcrossTenants(ctx.env, (tenant) =>
        queryOne<UserRow>(ctx.env, tenant.databaseId, `SELECT ${USER_COLUMNS} FROM users WHERE id = ?`, [userId]),
      );
      if (owner === null) {
        return notFound("User not found");
      }
      return jsonResponse(mapUserDetail(owner.value as unknown as Row));
    }),
  );

  router.put(
    "/api/user/:userId",
    withAuth(async (ctx) => {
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

      const updated = await updateUserInOwningTenant(ctx.env, userId, {
        ...(name === undefined ? {} : { name }),
        ...(birthdate === undefined ? {} : { birthdate }),
        ...(isActive === undefined ? {} : { isActive }),
        ...(isProfileImageSafe === undefined ? {} : { isProfileImageSafe }),
      });
      if (updated === null) {
        return notFound("User not found");
      }
      return jsonResponse(mapUserDetail(updated as unknown as Row));
    }),
  );

  router.get(
    "/api/user/:userId/identities",
    withAuth(async (ctx) => {
      const userId = ctx.params.userId ?? "";
      const identities = await fanOutWithTenant(ctx.env, async (tenant) =>
        queryAll<IdentityRow>(
          ctx.env,
          tenant.databaseId,
          "SELECT id, provider, identity, user_id, data, created_at, updated_at FROM identities WHERE user_id = ? ORDER BY created_at DESC",
          [userId],
        ),
      );
      const items = identities.map((entry) => mapIdentity(entry.value as unknown as Row));
      return jsonResponse(sortByCreatedDesc(items));
    }),
  );
}

function sortByCreatedDesc<T extends { _id: string; createdAt: string }>(items: T[]): T[] {
  return [...items].sort((left, right) => {
    if (left.createdAt !== right.createdAt) {
      return left.createdAt < right.createdAt ? 1 : -1;
    }
    return left._id < right._id ? 1 : -1;
  });
}
