/**
 * /api/admin-users: back-office accounts, their roles and their permissions.
 *
 * Every account lives in `admin_users` (control database) and holds one or more
 * roles. Roles grant permission bundles; `admin_user_permissions` adds single
 * permissions on top (`src/permissions.ts` owns the catalog). Reading needs
 * `admin-users.read`, every change needs `admin-users.write`.
 *
 * Guards that keep the back office usable:
 * - an admin cannot change their own roles, grants or active flag, so nobody
 *   locks themselves out (the password and name stay editable);
 * - the last active account with `admin-users.write` cannot be deactivated,
 *   stripped of that permission or deleted;
 * - a password reset and a deactivation end the account's sessions.
 */
import type { AdminUser, AdminUserChanges, AdminUserRow } from "./auth.ts";
import {
  deleteAdminUser,
  findAdminByEmail,
  findAdminById,
  hashPassword,
  insertAdminUser,
  listAdminUserRows,
  mapAdminUser,
  newAdminUserId,
  updateAdminPassword,
  updateAdminUser,
} from "./auth.ts";
import type { Env } from "./env.ts";
import {
  booleanFilter,
  errorResponse,
  intValue,
  jsonResponse,
  nonEmptyString,
  notFound,
  readJsonBody,
  stringValue,
} from "./http.ts";
import { clampPage, clampPageSize, DEFAULT_PAGE_SIZE, pageOf, pageOffset } from "./pagination.ts";
import type { PermissionKey } from "./permissions.ts";
import { normalizeGrants, normalizeRoles, permissionsForRoles, permissionCatalog } from "./permissions.ts";
import { withAuth, withPermission } from "./require-auth.ts";
import type { Router } from "./router.ts";
import { isoTimestamp } from "./rows.ts";
import { destroySessionsForAdmin } from "./session.ts";

export const MIN_PASSWORD_LENGTH = 8;
export const MAX_NAME_LENGTH = 100;
/** The permission that keeps the back office administrable. */
export const MANAGER_PERMISSION: PermissionKey = "admin-users.write";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface AdminUserListItem {
  _id: string;
  email: string;
  name: string;
  roles: string[];
  grants: string[];
  permissions: string[];
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface AdminUserInput {
  email: string;
  name: string;
  roles: string[];
  grants: string[];
}

export interface ValidationResult<T> {
  value?: T;
  error?: string;
}

/** The SPA shape of one back-office account; never the password hash. */
export function mapAdminUserListItem(row: AdminUserRow): AdminUserListItem {
  const user = mapAdminUser(row);
  const createdAt = isoTimestamp(row.created_at ?? null);
  const updatedAt = isoTimestamp(row.updated_at ?? null);
  return {
    _id: user._id,
    email: user.email,
    name: user.name,
    roles: user.roles,
    grants: user.grants,
    permissions: user.permissions,
    isActive: user.isActive,
    ...(createdAt === undefined ? {} : { createdAt }),
    ...(updatedAt === undefined ? {} : { updatedAt }),
  };
}

/**
 * Validate the create and update body. `grants` defaults to an empty list,
 * roles must come from the catalog.
 */
export function validateAdminUserInput(body: Record<string, unknown>): ValidationResult<AdminUserInput> {
  const email = (nonEmptyString(body.email) ?? "").toLowerCase();
  if (!EMAIL_PATTERN.test(email)) {
    return { error: "Enter a valid email address" };
  }

  const name = nonEmptyString(body.name) ?? "";
  if (name.length === 0) {
    return { error: "Name is required" };
  }
  if (name.length > MAX_NAME_LENGTH) {
    return { error: `Name must be at most ${MAX_NAME_LENGTH} characters` };
  }

  const roles = normalizeRoles(body.roles);
  if (roles === null) {
    return { error: "Choose at least one role from the catalog" };
  }

  const grants = normalizeGrants(body.grants ?? []);
  if (grants === null) {
    return { error: "Unknown permission in the extra permissions list" };
  }

  return { value: { email, name, roles, grants } };
}

export function validatePassword(value: unknown): ValidationResult<string> {
  const password = typeof value === "string" ? value : "";
  if (password.length < MIN_PASSWORD_LENGTH) {
    return { error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters` };
  }
  return { value: password };
}

/**
 * Changes an admin may not make to their own account. A second admin can still
 * do them, which keeps a locked-out account recoverable.
 */
export function validateSelfChange(
  actor: AdminUser,
  targetId: string,
  changes: { roles?: string[]; grants?: string[]; isActive?: boolean },
): string | null {
  if (actor._id !== targetId) {
    return null;
  }
  if (changes.roles !== undefined) {
    return "You cannot change your own roles";
  }
  if (changes.grants !== undefined) {
    return "You cannot change your own permissions";
  }
  if (changes.isActive === false) {
    return "You cannot deactivate your own account";
  }
  return null;
}

export interface ManagerRemoval {
  isActive?: boolean;
  permissions?: string[];
  deleted?: boolean;
}

/** The accounts with `admin-users.write` that survive a change to `targetId`. */
export function remainingAdminManagers(
  users: readonly AdminUser[],
  targetId: string,
  change: ManagerRemoval,
): AdminUser[] {
  return users.filter((user) => {
    if (user._id !== targetId) {
      return user.isActive && user.permissions.includes(MANAGER_PERMISSION);
    }
    if (change.deleted === true) {
      return false;
    }
    const isActive = change.isActive ?? user.isActive;
    const permissions = change.permissions ?? user.permissions;
    return isActive && permissions.includes(MANAGER_PERMISSION);
  });
}

function listResponse(
  items: AdminUserListItem[],
  total: number,
  page: number,
  pageSize: number,
): Record<string, unknown> {
  const paginated = pageOf(items, total, page, pageSize);
  return {
    adminUsers: paginated.items,
    total: paginated.total,
    page: paginated.page,
    pageSize: paginated.pageSize,
    totalPages: paginated.totalPages,
  };
}

async function emailTaken(env: Env, email: string, exceptId?: string): Promise<boolean> {
  const row = await findAdminByEmail(env, email);
  return row !== null && row.id !== exceptId;
}

async function allAdminUsers(env: Env): Promise<AdminUser[]> {
  const rows = await listAdminUserRows(env);
  return rows.map((row) => mapAdminUser(row));
}

export function register(router: Router): void {
  /**
   * The permission catalog and the role bundles. Static metadata without any
   * account data, so every signed-in admin may read it (the SPA labels the
   * roles of an account with it).
   */
  router.get(
    "/api/permissions",
    withAuth(async () => jsonResponse(permissionCatalog())),
  );

  router.get(
    "/api/admin-users",
    withPermission("admin-users.read", async (ctx) => {
      const page = clampPage(intValue(ctx.url.searchParams.get("page"), 1));
      const pageSize = clampPageSize(intValue(ctx.url.searchParams.get("pageSize"), DEFAULT_PAGE_SIZE));
      const search = (ctx.url.searchParams.get("search") ?? "").trim().toLowerCase();
      const role = ctx.url.searchParams.get("role") ?? "";
      const isActive = booleanFilter(ctx.url.searchParams.get("isActive"));

      const rows = await listAdminUserRows(ctx.env);
      const items = rows
        .map((row) => mapAdminUserListItem(row))
        .filter((item) => {
          if (search.length > 0 && !`${item.name} ${item.email}`.toLowerCase().includes(search)) {
            return false;
          }
          if (role.length > 0 && !item.roles.includes(role)) {
            return false;
          }
          if (isActive !== undefined && item.isActive !== isActive) {
            return false;
          }
          return true;
        });

      const start = pageOffset(page, pageSize);
      return jsonResponse(
        listResponse(items.slice(start, start + pageSize), items.length, page, pageSize),
      );
    }),
  );

  router.post(
    "/api/admin-users",
    withPermission(
      "admin-users.write",
      async (ctx) => {
        const body = await readJsonBody(ctx.request);
        const input = validateAdminUserInput(body);
        if (input.value === undefined) {
          return errorResponse(400, input.error ?? "Invalid admin user");
        }
        const password = validatePassword(body.password);
        if (password.value === undefined) {
          return errorResponse(400, password.error ?? "Invalid password");
        }
        if (await emailTaken(ctx.env, input.value.email)) {
          return errorResponse(409, "An admin with this email already exists");
        }

        const id = newAdminUserId();
        await insertAdminUser(ctx.env, {
          id,
          email: input.value.email,
          name: input.value.name,
          passwordHash: await hashPassword(password.value),
          roles: input.value.roles,
          grants: input.value.grants,
        });

        const row = await findAdminById(ctx.env, id);
        if (row === null) {
          return errorResponse(500, "Admin user could not be created");
        }
        return jsonResponse(mapAdminUserListItem(row), { status: 201 });
      },
    ),
  );

  router.get(
    "/api/admin-users/:adminUserId",
    withPermission("admin-users.read", async (ctx) => {
      const row = await findAdminById(ctx.env, ctx.params.adminUserId ?? "");
      if (row === null) {
        return notFound("Admin user not found");
      }
      return jsonResponse(mapAdminUserListItem(row));
    }),
  );

  router.put(
    "/api/admin-users/:adminUserId",
    withPermission(
      "admin-users.write",
      async (ctx, auth) => {
        const targetId = ctx.params.adminUserId ?? "";
        const row = await findAdminById(ctx.env, targetId);
        if (row === null) {
          return notFound("Admin user not found");
        }
        const target = mapAdminUser(row);

        const body = await readJsonBody(ctx.request);
        const hasRoles = body.roles !== undefined;
        const hasGrants = body.grants !== undefined;
        if (body.isActive !== undefined && typeof body.isActive !== "boolean") {
          return errorResponse(400, "isActive must be a boolean");
        }
        const hasIsActive = typeof body.isActive === "boolean";
        if (!hasRoles && !hasGrants && !hasIsActive && body.email === undefined && body.name === undefined) {
          return errorResponse(400, "Nothing to update");
        }

        // Merge the request over the current account, then validate the result.
        const merged: Record<string, unknown> = {
          email: stringValue(body.email) ?? target.email,
          name: stringValue(body.name) ?? target.name,
          roles: hasRoles ? body.roles : target.roles,
          grants: hasGrants ? body.grants : target.grants,
        };
        const input = validateAdminUserInput(merged);
        if (input.value === undefined) {
          return errorResponse(400, input.error ?? "Invalid admin user");
        }

        const changes: AdminUserChanges = {
          email: input.value.email,
          name: input.value.name,
          ...(hasRoles ? { roles: input.value.roles } : {}),
          ...(hasGrants ? { grants: input.value.grants } : {}),
          ...(hasIsActive ? { isActive: body.isActive === true } : {}),
        };

        const selfError = validateSelfChange(auth, targetId, changes);
        if (selfError !== null) {
          return errorResponse(400, selfError);
        }
        if (changes.email !== target.email && (await emailTaken(ctx.env, input.value.email, targetId))) {
          return errorResponse(409, "An admin with this email already exists");
        }

        const nextPermissions = permissionsForRoles(
          changes.roles ?? target.roles,
          changes.grants ?? target.grants,
        );
        const managers = remainingAdminManagers(await allAdminUsers(ctx.env), targetId, {
          ...(changes.isActive === undefined ? {} : { isActive: changes.isActive }),
          permissions: nextPermissions,
        });
        if (target.permissions.includes(MANAGER_PERMISSION) && managers.length === 0) {
          return errorResponse(409, "At least one active admin must keep admin user management");
        }

        await updateAdminUser(ctx.env, targetId, changes);
        if (changes.isActive === false) {
          await destroySessionsForAdmin(ctx.env, targetId);
        }

        const updated = await findAdminById(ctx.env, targetId);
        if (updated === null) {
          return notFound("Admin user not found");
        }
        return jsonResponse(mapAdminUserListItem(updated));
      },
    ),
  );

  router.delete(
    "/api/admin-users/:adminUserId",
    withPermission(
      "admin-users.write",
      async (ctx, auth) => {
        const targetId = ctx.params.adminUserId ?? "";
        if (targetId === auth._id) {
          return errorResponse(400, "You cannot delete your own account");
        }
        const row = await findAdminById(ctx.env, targetId);
        if (row === null) {
          return notFound("Admin user not found");
        }
        const target = mapAdminUser(row);
        if (target.permissions.includes(MANAGER_PERMISSION)) {
          const managers = remainingAdminManagers(await allAdminUsers(ctx.env), targetId, { deleted: true });
          if (managers.length === 0) {
            return errorResponse(409, "At least one active admin must keep admin user management");
          }
        }
        await deleteAdminUser(ctx.env, targetId);
        return jsonResponse({ success: true });
      },
    ),
  );

  router.post(
    "/api/admin-users/:adminUserId/password",
    withPermission(
      "admin-users.write",
      async (ctx, auth) => {
        const targetId = ctx.params.adminUserId ?? "";
        if (targetId === auth._id) {
          // The own password changes through /api/change-password, with the current one.
          return errorResponse(400, "Change your own password from the account page");
        }
        const row = await findAdminById(ctx.env, targetId);
        if (row === null) {
          return notFound("Admin user not found");
        }
        const body = await readJsonBody(ctx.request);
        const password = validatePassword(body.password);
        if (password.value === undefined) {
          return errorResponse(400, password.error ?? "Invalid password");
        }
        await updateAdminPassword(ctx.env, targetId, await hashPassword(password.value));
        await destroySessionsForAdmin(ctx.env, targetId);
        return jsonResponse({ success: true });
      },
    ),
  );
}
