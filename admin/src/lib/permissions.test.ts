import { describe, expect, it } from "vitest";

import {
  hasPermission,
  KNOWN_PERMISSIONS,
  PERMISSION,
  permissionSummary,
  roleLabel,
} from "./permissions";

const viewer = {
  permissions: ["users.read", "questions.read"],
};

describe("hasPermission", () => {
  it("is false without a user or without a permission list", () => {
    expect(hasPermission(null, PERMISSION.usersRead)).toBe(false);
    expect(hasPermission(undefined, PERMISSION.usersRead)).toBe(false);
    expect(hasPermission({}, PERMISSION.usersRead)).toBe(false);
  });

  it("matches only a permission in the list", () => {
    expect(hasPermission(viewer, PERMISSION.usersRead)).toBe(true);
    expect(hasPermission(viewer, PERMISSION.usersWrite)).toBe(false);
    expect(hasPermission({ permissions: [] }, PERMISSION.usersRead)).toBe(false);
  });
});

describe("PERMISSION", () => {
  it("spells every key as resource.action", () => {
    for (const key of KNOWN_PERMISSIONS) {
      expect(key).toMatch(/^[a-z-]+\.[a-z-]+$/);
    }
  });

  it("has no duplicate keys", () => {
    expect(new Set(KNOWN_PERMISSIONS).size).toBe(KNOWN_PERMISSIONS.length);
  });
});

describe("roleLabel", () => {
  const catalog = { roles: [{ key: "admin", label: "Administrator" }] };

  it("returns the catalog label", () => {
    expect(roleLabel(catalog, "admin")).toBe("Administrator");
  });

  it("falls back to the role key without a catalog entry", () => {
    expect(roleLabel(catalog, "moderator")).toBe("moderator");
    expect(roleLabel(null, "viewer")).toBe("viewer");
  });
});

describe("permissionSummary", () => {
  it("uses the singular for one permission", () => {
    expect(permissionSummary(["users.read"])).toBe("1 permission");
  });

  it("uses the plural for none and many", () => {
    expect(permissionSummary([])).toBe("0 permissions");
    expect(permissionSummary(["users.read", "users.write"])).toBe("2 permissions");
  });
});
