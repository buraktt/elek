/**
 * Permission keys the admin UI gates on.
 *
 * The source of truth is the catalog in `workers/admin-api/src/permissions.ts`;
 * the API sends the effective permissions of the signed-in admin on login and
 * on `GET /api/me`. These constants only name the keys the UI checks, so a
 * typo fails the type check instead of silently hiding a section.
 */
export const PERMISSION = {
  usersRead: "users.read",
  usersWrite: "users.write",
  usersDelete: "users.delete",
  identitiesRead: "identities.read",
  identitiesWrite: "identities.write",
  questionsRead: "questions.read",
  questionsWrite: "questions.write",
  questionsModerate: "questions.moderate",
  categoriesRead: "categories.read",
  categoriesWrite: "categories.write",
  votesRead: "votes.read",
  chatsRead: "chats.read",
  followingsRead: "followings.read",
  followingsWrite: "followings.write",
  deviceTokensRead: "device-tokens.read",
  deviceTokensWrite: "device-tokens.write",
  refreshTokensRead: "refresh-tokens.read",
  refreshTokensDelete: "refresh-tokens.delete",
  statisticsRead: "statistics.read",
  adminUsersRead: "admin-users.read",
  adminUsersWrite: "admin-users.write",
} as const;

export type Permission = (typeof PERMISSION)[keyof typeof PERMISSION];

/** Every permission the UI knows; the catalog from the API is the full list. */
export const KNOWN_PERMISSIONS: readonly Permission[] = Object.values(PERMISSION);

/** True when the signed-in admin holds `permission`; an empty list grants nothing. */
export function hasPermission(
  user: { permissions?: readonly string[] } | null | undefined,
  permission: string,
): boolean {
  return user?.permissions?.includes(permission) ?? false;
}

/** Role labels of the catalog the API sent, falling back to the raw role key. */
export function roleLabel(
  catalog: { roles: Array<{ key: string; label: string }> } | null,
  role: string,
): string {
  return catalog?.roles.find((entry) => entry.key === role)?.label ?? role;
}

/** Human-readable permission count for a list row, e.g. `12 permissions`. */
export function permissionSummary(permissions: readonly string[]): string {
  return permissions.length === 1 ? "1 permission" : `${permissions.length} permissions`;
}
