import test from "node:test";
import assert from "node:assert/strict";
import {
  ALL_PERMISSIONS,
  hasPermission,
  isPermissionKey,
  isRoleKey,
  normalizeGrants,
  normalizeRoles,
  permissionCatalog,
  PERMISSIONS,
  permissionsForRoles,
  ROLES,
} from "../src/permissions.ts";
import type { PermissionKey, RoleDefinition } from "../src/permissions.ts";

/** The keys in catalog order, so an ordering assertion does not restate the catalog. */
function catalogOrder(keys: readonly string[]): PermissionKey[] {
  return ALL_PERMISSIONS.filter((key) => keys.includes(key));
}

function role(key: string): RoleDefinition {
  const found = ROLES.find((candidate) => candidate.key === key);
  assert.ok(found, `role ${key} is missing from the catalog`);
  return found;
}

const ADMIN = role("admin");
const MODERATOR = role("moderator");
const VIEWER = role("viewer");

test("every permission has a unique key and a non-empty group, label and description", () => {
  const keys = PERMISSIONS.map((permission) => permission.key);
  assert.equal(new Set(keys).size, keys.length, "duplicate permission key");

  for (const permission of PERMISSIONS) {
    assert.equal(typeof permission.key, "string");
    assert.match(permission.key, /^[a-z-]+\.[a-z-]+$/, `${permission.key} is not <resource>.<action>`);
    for (const field of ["group", "label", "description"] as const) {
      const value = permission[field];
      assert.equal(typeof value, "string", `${permission.key} has no ${field}`);
      assert.ok(value.trim().length > 0, `${permission.key} has an empty ${field}`);
    }
  }

  assert.deepEqual([...ALL_PERMISSIONS], keys);
});

test("the admin role holds every permission", () => {
  assert.deepEqual([...ADMIN.permissions], [...ALL_PERMISSIONS]);
});

test("the viewer role only reads product data", () => {
  for (const key of VIEWER.permissions) {
    assert.equal(key.endsWith(".write"), false, `viewer must not hold ${key}`);
    assert.equal(key.startsWith("admin-users."), false, `viewer must not hold ${key}`);
  }
  assert.equal(VIEWER.permissions.includes("questions.moderate"), false);
  assert.equal(VIEWER.permissions.includes("refresh-tokens.delete"), false);
  assert.ok(VIEWER.permissions.includes("users.read"));
});

test("only the admin role deletes users", () => {
  assert.ok(ADMIN.permissions.includes("users.delete"));
  assert.equal(MODERATOR.permissions.includes("users.delete"), false);
  assert.equal(VIEWER.permissions.includes("users.delete"), false);
});

test("the moderator role edits product data but never back-office accounts", () => {
  for (const key of ["users.write", "questions.write", "questions.moderate", "refresh-tokens.delete"] as const) {
    assert.ok(MODERATOR.permissions.includes(key), `moderator must hold ${key}`);
  }

  // Every read permission is in the bundle, except the back-office one.
  for (const key of ALL_PERMISSIONS) {
    if (!key.endsWith(".read") || key === "admin-users.read") {
      continue;
    }
    assert.ok(MODERATOR.permissions.includes(key), `moderator must hold ${key}`);
  }

  assert.equal(MODERATOR.permissions.includes("admin-users.read"), false);
  assert.equal(MODERATOR.permissions.includes("admin-users.write"), false);
});

test("permissionsForRoles answers the role bundle in catalog order", () => {
  assert.deepEqual(permissionsForRoles(["viewer"]), catalogOrder(VIEWER.permissions));
});

test("permissionsForRoles adds grants and ignores unknown roles and grants", () => {
  const granted = permissionsForRoles(["viewer"], ["users.write"]);
  assert.ok(granted.includes("users.write"));
  assert.equal(granted.indexOf("users.write"), granted.indexOf("users.read") + 1, "grants follow catalog order");
  assert.deepEqual(granted, catalogOrder([...VIEWER.permissions, "users.write"]));

  assert.deepEqual(permissionsForRoles(["owner"]), []);
  assert.deepEqual(permissionsForRoles(["owner"], ["nope"]), []);
  assert.deepEqual(permissionsForRoles(["viewer"], ["nope"]), catalogOrder(VIEWER.permissions));
});

test("permissionsForRoles never duplicates a permission", () => {
  const permissions = permissionsForRoles(["admin", "admin"], ["users.read", "users.read"]);
  assert.deepEqual(permissions, [...ALL_PERMISSIONS]);
  assert.equal(new Set(permissions).size, permissions.length);
  assert.deepEqual(permissionsForRoles([], []), []);
});

test("normalizeRoles keeps known roles in catalog order", () => {
  assert.deepEqual(normalizeRoles(["viewer"]), ["viewer"]);
  assert.deepEqual(normalizeRoles(["moderator", "admin"]), ["admin", "moderator"]);
  assert.deepEqual(normalizeRoles(["viewer", "viewer"]), ["viewer"]);
});

test("normalizeRoles rejects values that are not a role list", () => {
  assert.equal(normalizeRoles([]), null);
  assert.equal(normalizeRoles("admin"), null);
  assert.equal(normalizeRoles(["owner"]), null);
  assert.equal(normalizeRoles([42]), null);
  assert.equal(normalizeRoles(undefined), null);
});

test("normalizeGrants keeps known keys in catalog order", () => {
  assert.deepEqual(normalizeGrants(["users.write", "users.read"]), ["users.read", "users.write"]);
  assert.deepEqual(normalizeGrants([]), []);
  assert.equal(normalizeGrants(["nope"]), null);
  assert.equal(normalizeGrants("users.read"), null);
  assert.equal(normalizeGrants(undefined), null);
});

test("isPermissionKey and isRoleKey accept the catalog and nothing else", () => {
  assert.equal(isPermissionKey("users.read"), true);
  assert.equal(isPermissionKey("admin-users.write"), true);
  assert.equal(isPermissionKey("users.purge"), false);
  assert.equal(isPermissionKey(""), false);
  assert.equal(isPermissionKey(42), false);
  assert.equal(isPermissionKey(undefined), false);

  for (const candidate of ROLES) {
    assert.equal(isRoleKey(candidate.key), true);
  }
  assert.equal(isRoleKey("owner"), false);
  assert.equal(isRoleKey("Admin"), false);
  assert.equal(isRoleKey(42), false);
  assert.equal(isRoleKey(null), false);
});

test("hasPermission checks the effective list", () => {
  const permissions = permissionsForRoles(["moderator"]);
  assert.equal(hasPermission(permissions, "users.write"), true);
  assert.equal(hasPermission(permissions, "admin-users.write"), false);
  assert.equal(hasPermission([], "users.read"), false);
});

test("permissionCatalog returns the permissions and the roles", () => {
  const catalog = permissionCatalog();
  assert.deepEqual(catalog.permissions, PERMISSIONS);
  assert.deepEqual(catalog.roles, ROLES);
  assert.deepEqual(
    catalog.roles.map((candidate) => candidate.key),
    ["admin", "moderator", "viewer"],
  );
});
