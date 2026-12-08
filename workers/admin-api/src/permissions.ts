/**
 * Permission catalog and role bundles of the admin back office.
 *
 * One place owns what an admin may do. A permission is `<resource>.<action>`;
 * a role is a named bundle of permissions, and an admin account holds roles
 * (`admin_users.roles`) plus optional extra grants
 * (`admin_user_permissions` rows). The effective permissions of an account are
 * the union of its roles' permissions and its grants.
 *
 * The `admin` role always holds every permission, so a new permission is
 * granted to administrators without touching a role definition. The SPA reads
 * this catalog from `GET /api/permissions`; it never hardcodes the mapping.
 */

export interface PermissionDefinition {
  key: string;
  group: string;
  label: string;
  description: string;
}

/** Every permission, in the order the SPA lists them. */
export const PERMISSIONS = [
  {
    key: "users.read",
    group: "Users",
    label: "View users",
    description: "Search and read product users and their identities.",
  },
  {
    key: "users.write",
    group: "Users",
    label: "Edit users",
    description: "Rename, deactivate and change the flags of a product user.",
  },
  {
    key: "users.delete",
    group: "Users",
    label: "Delete users",
    description: "Permanently delete a user and everything the user owns. Held by administrators only.",
  },
  {
    key: "identities.read",
    group: "Identities",
    label: "View identities",
    description: "Read the identities attached to product users.",
  },
  {
    key: "identities.write",
    group: "Identities",
    label: "Edit identities",
    description: "Create, update and delete identities.",
  },
  {
    key: "questions.read",
    group: "Questions",
    label: "View questions",
    description: "Read questions, their choices and similar questions.",
  },
  {
    key: "questions.write",
    group: "Questions",
    label: "Edit questions",
    description: "Create, update and delete questions and their choices.",
  },
  {
    key: "questions.moderate",
    group: "Questions",
    label: "Moderate questions",
    description: "Moderate answers to questions generated from other users' questions.",
  },
  {
    key: "categories.read",
    group: "Categories",
    label: "View categories",
    description: "Read question categories.",
  },
  {
    key: "categories.write",
    group: "Categories",
    label: "Edit categories",
    description: "Create, update and delete question categories.",
  },
  {
    key: "votes.read",
    group: "Votes",
    label: "View votes",
    description: "Read the votes users cast on questions.",
  },
  {
    key: "chats.read",
    group: "Chats",
    label: "View chats",
    description: "Read chats and their messages.",
  },
  {
    key: "followings.read",
    group: "Followings",
    label: "View followings",
    description: "Read who follows whom.",
  },
  {
    key: "followings.write",
    group: "Followings",
    label: "Edit followings",
    description: "Create, update and delete followings.",
  },
  {
    key: "device-tokens.read",
    group: "Device tokens",
    label: "View device tokens",
    description: "Read the device tokens of the mobile apps.",
  },
  {
    key: "device-tokens.write",
    group: "Device tokens",
    label: "Edit device tokens",
    description: "Update and delete device tokens.",
  },
  {
    key: "refresh-tokens.read",
    group: "Refresh tokens",
    label: "View refresh tokens",
    description: "Read refresh tokens.",
  },
  {
    key: "refresh-tokens.delete",
    group: "Refresh tokens",
    label: "Delete refresh tokens",
    description: "Revoke a refresh token, which signs the session out.",
  },
  {
    key: "statistics.read",
    group: "Dashboard",
    label: "View dashboard",
    description: "Read the counters on the home page.",
  },
  {
    key: "admin-users.read",
    group: "Admin users",
    label: "View admin users",
    description: "Read back-office accounts, their roles and their permissions.",
  },
  {
    key: "admin-users.write",
    group: "Admin users",
    label: "Manage admin users",
    description: "Create, edit, deactivate and delete back-office accounts and reset their passwords.",
  },
] as const satisfies readonly PermissionDefinition[];

export type PermissionKey = (typeof PERMISSIONS)[number]["key"];

export const ALL_PERMISSIONS: readonly PermissionKey[] = PERMISSIONS.map((permission) => permission.key);

export interface RoleDefinition {
  key: string;
  label: string;
  description: string;
  permissions: readonly PermissionKey[];
}

const READ_PERMISSIONS: readonly PermissionKey[] = ALL_PERMISSIONS.filter(
  (key) => key.endsWith(".read") && key !== "admin-users.read",
);

const MODERATOR_EXTRA_PERMISSIONS: readonly PermissionKey[] = [
  "users.write",
  "identities.write",
  "questions.write",
  "questions.moderate",
  "categories.write",
  "followings.write",
  "device-tokens.write",
  "refresh-tokens.delete",
];

/** Every role, in the order the SPA lists them. */
export const ROLES: readonly RoleDefinition[] = [
  {
    key: "admin",
    label: "Administrator",
    description: "Everything, including back-office accounts and their permissions.",
    permissions: ALL_PERMISSIONS,
  },
  {
    key: "moderator",
    label: "Moderator",
    description: "Reads all product data and edits users, identities, questions, categories, followings and device tokens.",
    permissions: ALL_PERMISSIONS.filter(
      (key) => READ_PERMISSIONS.includes(key) || MODERATOR_EXTRA_PERMISSIONS.includes(key),
    ),
  },
  {
    key: "viewer",
    label: "Viewer",
    description: "Reads product data. No edits and no back-office accounts.",
    permissions: READ_PERMISSIONS,
  },
];

const PERMISSION_KEYS: ReadonlySet<string> = new Set(ALL_PERMISSIONS);
const ROLE_BY_KEY: ReadonlyMap<string, RoleDefinition> = new Map(ROLES.map((role) => [role.key, role]));

export function isPermissionKey(value: unknown): value is PermissionKey {
  return typeof value === "string" && PERMISSION_KEYS.has(value);
}

export function isRoleKey(value: unknown): value is string {
  return typeof value === "string" && ROLE_BY_KEY.has(value);
}

/** Effective permissions: the union of the role bundles and the extra grants, in catalog order. */
export function permissionsForRoles(
  roles: readonly string[],
  grants: readonly string[] = [],
): PermissionKey[] {
  const allowed = new Set<string>();
  for (const role of roles) {
    for (const permission of ROLE_BY_KEY.get(role)?.permissions ?? []) {
      allowed.add(permission);
    }
  }
  for (const grant of grants) {
    if (isPermissionKey(grant)) {
      allowed.add(grant);
    }
  }
  return ALL_PERMISSIONS.filter((key) => allowed.has(key));
}

export function hasPermission(permissions: readonly string[], permission: string): boolean {
  return permissions.includes(permission);
}

/**
 * Validate a role list from a request body. Keeps only known roles and keeps
 * the catalog order; `null` means the value is not a usable role list (empty
 * arrays and unknown role names are rejected).
 */
export function normalizeRoles(value: unknown): string[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  const requested = new Set<string>();
  for (const entry of value) {
    if (!isRoleKey(entry)) {
      return null;
    }
    requested.add(entry);
  }
  if (requested.size === 0) {
    return null;
  }
  return ROLES.filter((role) => requested.has(role.key)).map((role) => role.key);
}

/** Validate extra permission grants; `null` means the value is not a usable list. */
export function normalizeGrants(value: unknown): PermissionKey[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  if (!value.every(isPermissionKey)) {
    return null;
  }
  const requested = new Set(value);
  return ALL_PERMISSIONS.filter((key) => requested.has(key));
}

/** The catalog the SPA renders: permissions plus roles. */
export function permissionCatalog(): {
  permissions: readonly PermissionDefinition[];
  roles: readonly RoleDefinition[];
} {
  return { permissions: PERMISSIONS, roles: ROLES };
}
