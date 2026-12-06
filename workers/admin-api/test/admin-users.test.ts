import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { register as registerAccount } from "../src/account.ts";
import {
  mapAdminUserListItem,
  MAX_NAME_LENGTH,
  MIN_PASSWORD_LENGTH,
  remainingAdminManagers,
  register as registerAdminUsers,
  validateAdminUserInput,
  validatePassword,
  validateSelfChange,
} from "../src/admin-users.ts";
import type { AdminUserListItem } from "../src/admin-users.ts";
import type { AdminUser, AdminUserChanges, AdminUserRow } from "../src/auth.ts";
import { hashPassword, insertAdminUser, updateAdminUser } from "../src/auth.ts";
import type { Env } from "../src/env.ts";
import { ALL_PERMISSIONS, permissionsForRoles } from "../src/permissions.ts";
import { dispatch, Router } from "../src/router.ts";
import { createSession } from "../src/session.ts";
import { register as registerUsers } from "../src/users.ts";

/** The D1 migrations of this checkout; a string path keeps node:fs and workers-types happy. */
const MIGRATIONS_DIR = decodeURIComponent(new URL("../../../migrations/d1/", import.meta.url).pathname);

const CONTROL_SCHEMA = schemaOf("control");
const DATA_SCHEMA = schemaOf("data");
const PASSWORD = "password123";
/** Every seeded account shares one hash: PBKDF2 is salted per call, but 1000 rounds per seed is waste. */
let seedPasswordHash: Promise<string> | null = null;

type Row = Record<string, unknown>;
type Bindable = string | number | bigint | null | Uint8Array;

/** Every migration of one database, in numeric order (`0001`, `0002`, ...). */
function schemaOf(kind: "control" | "data"): string {
  return readdirSync(MIGRATIONS_DIR)
    .filter((name) => new RegExp(`^\\d+_${kind}(\\.|_)`).test(name))
    .sort()
    .map((name) => readFileSync(join(MIGRATIONS_DIR, name), "utf8"))
    .join("\n");
}

/** The D1 binding surface the Worker calls, over one in-memory SQLite connection. */
function binding(database: DatabaseSync): D1Database {
  return {
    prepare(sql: string) {
      const statement = database.prepare(sql);
      let params: Bindable[] = [];
      const bound = {
        bind(...values: Bindable[]) {
          params = values;
          return bound;
        },
        async all<T>() {
          const results = (statement.all(...params) as Row[]).map((row) => ({ ...row })) as T[];
          return { results, success: true, meta: { changes: 0 } };
        },
        async first<T>() {
          const row = statement.get(...params) as Row | undefined;
          return row === undefined ? null : ({ ...row } as T);
        },
        async run() {
          const info = statement.run(...params);
          return { success: true, results: [], meta: { changes: Number(info.changes) } };
        },
      };
      return bound;
    },
    async batch(statements: Array<{ run(): Promise<unknown> }>) {
      // D1 runs a batch as one transaction: any failure rolls every statement back.
      database.exec("BEGIN");
      try {
        const results = [];
        for (const statement of statements) {
          results.push(await statement.run());
        }
        database.exec("COMMIT");
        return results;
      } catch (error) {
        database.exec("ROLLBACK");
        throw error;
      }
    },
  } as unknown as D1Database;
}

function openDatabase(schema: string): D1Database {
  const database = new DatabaseSync(":memory:");
  database.exec(schema);
  return binding(database);
}

/** No test needs the vector index; touching it is a bug in the route under test. */
function unusedVectorize(): Vectorize {
  const fail = (): never => {
    throw new Error("VECTORIZE_QUESTIONS must not be used by the admin user routes");
  };
  return {
    insert: fail,
    upsert: fail,
    query: fail,
    getByIds: fail,
    deleteByIds: fail,
    describe: fail,
  } as unknown as Vectorize;
}

const CTX = { waitUntil() {}, passThroughOnException() {} } as unknown as ExecutionContext;

function fixture(): { env: Env; router: Router } {
  const env: Env = {
    CONTROL_DB: openDatabase(CONTROL_SCHEMA),
    DATA_DB: openDatabase(DATA_SCHEMA),
    VECTORIZE_QUESTIONS: unusedVectorize(),
    SESSION_SECRET: "test-session-secret",
  };
  const router = new Router();
  registerAccount(router);
  registerAdminUsers(router);
  registerUsers(router);
  return { env, router };
}

async function passwordHash(): Promise<string> {
  seedPasswordHash ??= hashPassword(PASSWORD, { iterations: 1000 });
  return seedPasswordHash;
}

interface SeedAdmin {
  id: string;
  email: string;
  name?: string;
  roles?: string[];
  grants?: string[];
  isActive?: boolean;
}

/** Insert one back-office account straight into the control database. */
async function seedAdmin(env: Env, seed: SeedAdmin): Promise<string> {
  await insertAdminUser(env, {
    id: seed.id,
    email: seed.email,
    name: seed.name ?? seed.email,
    passwordHash: await passwordHash(),
    roles: seed.roles ?? ["admin"],
    grants: seed.grants ?? [],
  });
  if (seed.isActive === false) {
    await updateAdminUser(env, seed.id, { isActive: false });
  }
  return seed.id;
}

interface ApiResult {
  status: number;
  text: string;
  json: unknown;
}

async function readResult(response: Response): Promise<ApiResult> {
  const text = await response.text();
  return { status: response.status, text, json: text.length > 0 ? (JSON.parse(text) as unknown) : null };
}

interface CallOptions {
  cookie?: string;
  body?: unknown;
}

async function call(
  env: Env,
  router: Router,
  method: string,
  path: string,
  options: CallOptions = {},
): Promise<ApiResult> {
  const headers = new Headers();
  if (options.cookie !== undefined) {
    headers.set("cookie", `session=${options.cookie}`);
  }
  if (options.body !== undefined) {
    headers.set("content-type", "application/json");
  }
  const request = new Request(`http://localhost:8787${path}`, {
    method,
    headers,
    ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
  });
  return readResult(await dispatch(router, request, env, CTX));
}

/**
 * Invoke a matched route handler directly, with an auth object of our own.
 *
 * Used for the "last manager" guard only: a real session cannot reach it,
 * because `withPermission` resolves the caller's permissions from
 * `admin_users` and the caller is therefore always an active manager - which
 * keeps the guard's `managers.length === 0` from being true. The HTTP
 * behaviour a real session sees is covered by the tests above these.
 */
async function callHandler(
  env: Env,
  router: Router,
  method: string,
  path: string,
  auth: AdminUser,
  options: CallOptions = {},
): Promise<ApiResult> {
  const match = router.match(method, path);
  assert.ok(match !== null, `${method} ${path} is not registered`);
  const headers = new Headers();
  if (options.body !== undefined) {
    headers.set("content-type", "application/json");
  }
  const request = new Request(`http://localhost:8787${path}`, {
    method,
    headers,
    ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
  });
  return readResult(
    await match.handler({
      request,
      url: new URL(request.url),
      params: match.params,
      env,
      ctx: CTX,
      auth,
    }),
  );
}

/** An auth object that holds the permission while its account row does not hold a manager role. */
function managerAuth(id: string): AdminUser {
  return {
    _id: id,
    email: "manager@example.com",
    name: "Manager",
    roles: ["viewer"],
    grants: [],
    permissions: [...ALL_PERMISSIONS],
    isActive: true,
  };
}

interface AdminUsersResponse {
  adminUsers: AdminUserListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

interface ErrorResponse {
  error: string;
}

interface LoginResponse {
  success: boolean;
  user: AdminUser;
}

interface PermissionsResponse {
  permissions: Array<{ key: string; group: string; label: string; description: string }>;
  roles: Array<{ key: string; label: string; description: string; permissions: string[] }>;
}

function errorOf(result: ApiResult): string {
  return (result.json as ErrorResponse).error;
}

function ids(result: ApiResult): string[] {
  return (result.json as AdminUsersResponse).adminUsers.map((item) => item._id);
}

function adminUserRow(overrides: Partial<AdminUserRow> = {}): AdminUserRow {
  return {
    id: "admin-1",
    email: "ada@example.com",
    name: "Ada",
    password_hash: "pbkdf2-sha256$1000$c2FsdA==$aGFzaA==",
    roles: '["viewer"]',
    is_active: 1,
    permission_grants: "users.write",
    created_at: Date.UTC(2024, 0, 2, 3, 4, 5),
    updated_at: Date.UTC(2024, 0, 3, 3, 4, 5),
    ...overrides,
  };
}

function adminUser(id: string, overrides: Partial<AdminUser> = {}): AdminUser {
  return {
    _id: id,
    email: `${id}@example.com`,
    name: id,
    roles: ["admin"],
    grants: [],
    permissions: [...ALL_PERMISSIONS],
    isActive: true,
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Pure validation and guards
// ---------------------------------------------------------------------------

test("validateAdminUserInput accepts a valid body and lowercases the email", () => {
  const result = validateAdminUserInput({
    email: "  Ada@Example.COM ",
    name: "  Ada Lovelace ",
    roles: ["viewer"],
  });
  assert.deepEqual(result, {
    value: { email: "ada@example.com", name: "Ada Lovelace", roles: ["viewer"], grants: [] },
  });

  const granted = validateAdminUserInput({
    email: "ada@example.com",
    name: "Ada",
    roles: ["moderator"],
    grants: ["users.write", "users.read"],
  });
  assert.deepEqual(granted.value?.grants, ["users.read", "users.write"]);
});

test("validateAdminUserInput rejects invalid emails", () => {
  for (const email of ["", "ada", "ada@", "@example.com", "ada example.com", undefined]) {
    const result = validateAdminUserInput({ email, name: "Ada", roles: ["viewer"] });
    assert.equal(result.value, undefined, `accepted ${String(email)}`);
    assert.equal(result.error, "Enter a valid email address");
  }
});

test("validateAdminUserInput rejects a missing or overlong name", () => {
  for (const name of ["", "   ", undefined]) {
    const result = validateAdminUserInput({ email: "ada@example.com", name, roles: ["viewer"] });
    assert.equal(result.value, undefined);
    assert.equal(result.error, "Name is required");
  }

  const tooLong = validateAdminUserInput({
    email: "ada@example.com",
    name: "a".repeat(MAX_NAME_LENGTH + 1),
    roles: ["viewer"],
  });
  assert.equal(tooLong.value, undefined);
  assert.equal(tooLong.error, `Name must be at most ${MAX_NAME_LENGTH} characters`);

  const longest = validateAdminUserInput({
    email: "ada@example.com",
    name: "a".repeat(MAX_NAME_LENGTH),
    roles: ["viewer"],
  });
  assert.equal(longest.value?.name.length, MAX_NAME_LENGTH);
});

test("validateAdminUserInput rejects a missing, empty or unknown role list", () => {
  for (const roles of [undefined, [], ["owner"], "admin", [42]]) {
    const result = validateAdminUserInput({ email: "ada@example.com", name: "Ada", roles });
    assert.equal(result.value, undefined, `accepted ${JSON.stringify(roles)}`);
    assert.equal(result.error, "Choose at least one role from the catalog");
  }
});

test("validateAdminUserInput rejects an unknown extra permission", () => {
  const result = validateAdminUserInput({
    email: "ada@example.com",
    name: "Ada",
    roles: ["viewer"],
    grants: ["nope"],
  });
  assert.equal(result.value, undefined);
  assert.equal(result.error, "Unknown permission in the extra permissions list");
});

test("validatePassword accepts 8 characters and rejects less", () => {
  assert.deepEqual(validatePassword(PASSWORD), { value: PASSWORD });
  assert.deepEqual(validatePassword("a".repeat(MIN_PASSWORD_LENGTH)), {
    value: "a".repeat(MIN_PASSWORD_LENGTH),
  });

  const short = validatePassword("a".repeat(MIN_PASSWORD_LENGTH - 1));
  assert.equal(short.value, undefined);
  assert.equal(short.error, `Password must be at least ${MIN_PASSWORD_LENGTH} characters`);

  for (const value of [undefined, 42, null, {}]) {
    assert.equal(validatePassword(value).value, undefined, `accepted ${JSON.stringify(value)}`);
  }
});

test("validateSelfChange blocks the self-lockout, allows the rest", () => {
  const actor = adminUser("admin-1");

  assert.equal(validateSelfChange(actor, "admin-1", { roles: ["viewer"] }), "You cannot change your own roles");
  assert.equal(validateSelfChange(actor, "admin-1", { grants: ["users.read"] }), "You cannot change your own permissions");
  assert.equal(validateSelfChange(actor, "admin-1", { isActive: false }), "You cannot deactivate your own account");
  // Changing only the profile is fine: the guarded fields are the role, the grants and the active flag.
  const profileChanges: AdminUserChanges = { name: "Ada", email: "ada@example.com" };
  assert.equal(validateSelfChange(actor, "admin-1", profileChanges), null);

  // A second admin can do all of it, which keeps an account recoverable.
  assert.equal(validateSelfChange(actor, "admin-2", { roles: ["viewer"] }), null);
  assert.equal(validateSelfChange(actor, "admin-2", { grants: ["users.read"] }), null);
  assert.equal(validateSelfChange(actor, "admin-2", { isActive: false }), null);
});

test("remainingAdminManagers keeps one manager when another one is removed", () => {
  const manager = adminUser("admin-1");
  const other = adminUser("admin-2");

  assert.deepEqual(remainingAdminManagers([manager, other], "admin-1", { deleted: true }), [other]);
  assert.deepEqual(
    remainingAdminManagers([manager, other], "admin-2", { permissions: permissionsForRoles(["viewer"]) }),
    [manager],
  );
});

test("remainingAdminManagers is empty when the only manager loses its management", () => {
  const manager = adminUser("admin-1");

  assert.deepEqual(remainingAdminManagers([manager], "admin-1", { deleted: true }), []);
  assert.deepEqual(remainingAdminManagers([manager], "admin-1", { isActive: false }), []);
  assert.deepEqual(
    remainingAdminManagers([manager], "admin-1", { permissions: permissionsForRoles(["viewer"]) }),
    [],
  );

  // A change that leaves the management in place still counts the account.
  assert.deepEqual(remainingAdminManagers([manager], "admin-1", { isActive: true }), [manager]);
});

test("remainingAdminManagers never counts an inactive account", () => {
  const target = adminUser("admin-1");
  const inactive = adminUser("admin-2", { isActive: false });

  assert.deepEqual(remainingAdminManagers([target, inactive], "admin-1", { deleted: true }), []);
  assert.deepEqual(remainingAdminManagers([inactive], "admin-1", { deleted: true }), []);
});

test("mapAdminUserListItem maps a row to the SPA shape without the password", () => {
  const item = mapAdminUserListItem(adminUserRow());

  assert.deepEqual(item, {
    _id: "admin-1",
    email: "ada@example.com",
    name: "Ada",
    roles: ["viewer"],
    grants: ["users.write"],
    permissions: permissionsForRoles(["viewer"], ["users.write"]),
    isActive: true,
    createdAt: "2024-01-02T03:04:05.000Z",
    updatedAt: "2024-01-03T03:04:05.000Z",
  });
  assert.equal(Object.hasOwn(item, "password"), false);
  assert.doesNotMatch(JSON.stringify(item), /pbkdf2|password/i);
});

test("mapAdminUserListItem reads an inactive account and a missing grant column", () => {
  const item = mapAdminUserListItem(
    adminUserRow({ is_active: 0, permission_grants: null, roles: '["admin","viewer"]' }),
  );

  assert.equal(item.isActive, false);
  assert.deepEqual(item.roles, ["admin", "viewer"]);
  assert.deepEqual(item.grants, []);
  assert.deepEqual(item.permissions, [...ALL_PERMISSIONS]);
});

// ---------------------------------------------------------------------------
// /api/admin-users over an in-memory D1
// ---------------------------------------------------------------------------

test("GET /api/admin-users without a session cookie answers 401", async () => {
  const { env, router } = fixture();
  await seedAdmin(env, { id: "admin-1", email: "admin@example.com" });

  const result = await call(env, router, "GET", "/api/admin-users");
  assert.equal(result.status, 401);
  assert.deepEqual(result.json, { error: "Unauthorized" });
});

test("a viewer may read the permission catalog but not the admin users", async () => {
  const { env, router } = fixture();
  const viewerId = await seedAdmin(env, { id: "viewer-1", email: "viewer@example.com", roles: ["viewer"] });
  const cookie = await createSession(env, viewerId);

  const denied = await call(env, router, "GET", "/api/admin-users", { cookie });
  assert.equal(denied.status, 403);
  assert.deepEqual(denied.json, { error: "Missing permission: admin-users.read" });

  const catalog = await call(env, router, "GET", "/api/permissions", { cookie });
  assert.equal(catalog.status, 200);
  const body = catalog.json as PermissionsResponse;
  assert.ok(body.permissions.some((permission) => permission.key === "admin-users.write"));
  assert.deepEqual(
    body.roles.map((role) => role.key),
    ["admin", "moderator", "viewer"],
  );
  assert.ok(body.roles.find((role) => role.key === "admin")?.permissions.includes("admin-users.write"));
});

test("an admin lists every account and no password hash reaches the JSON", async () => {
  const { env, router } = fixture();
  const adminId = await seedAdmin(env, { id: "admin-1", email: "admin@example.com", name: "Ada", roles: ["admin"] });
  await seedAdmin(env, { id: "viewer-1", email: "viewer@example.com", name: "Vic", roles: ["viewer"] });
  const cookie = await createSession(env, adminId);

  const result = await call(env, router, "GET", "/api/admin-users", { cookie });
  assert.equal(result.status, 200);
  const list = result.json as AdminUsersResponse;
  assert.deepEqual(list.adminUsers.map((item) => item._id), ["admin-1", "viewer-1"]);
  assert.equal(list.total, 2);
  assert.doesNotMatch(result.text, /pbkdf2/i);
  assert.doesNotMatch(result.text, /password/i);

  const [adminItem, viewerItem] = list.adminUsers;
  assert.ok(adminItem !== undefined && viewerItem !== undefined);
  assert.ok(adminItem.permissions.includes("admin-users.write"));
  assert.equal(viewerItem.permissions.includes("admin-users.read"), false);
  assert.equal(viewerItem.isActive, true);
  assert.equal(adminItem.email, "admin@example.com");
});

test("GET /api/admin-users narrows the list by search, role and isActive", async () => {
  const { env, router } = fixture();
  const adminId = await seedAdmin(env, { id: "admin-1", email: "admin@example.com", name: "Ada Lovelace" });
  await seedAdmin(env, { id: "viewer-1", email: "viewer@example.com", name: "Vic Viewer", roles: ["viewer"] });
  await seedAdmin(env, {
    id: "retired-1",
    email: "retired@example.com",
    name: "Rita Retired",
    roles: ["viewer"],
    isActive: false,
  });
  const cookie = await createSession(env, adminId);

  const searched = await call(env, router, "GET", "/api/admin-users?search=lovelace", { cookie });
  assert.equal(searched.status, 200);
  assert.deepEqual(ids(searched), ["admin-1"]);

  const byEmail = await call(env, router, "GET", "/api/admin-users?search=EXAMPLE.COM", { cookie });
  assert.equal((byEmail.json as AdminUsersResponse).total, 3);

  const byRole = await call(env, router, "GET", "/api/admin-users?role=viewer", { cookie });
  assert.deepEqual(ids(byRole), ["retired-1", "viewer-1"]);

  const inactive = await call(env, router, "GET", "/api/admin-users?isActive=false", { cookie });
  assert.deepEqual(ids(inactive), ["retired-1"]);

  const activeViewers = await call(env, router, "GET", "/api/admin-users?role=viewer&isActive=true", { cookie });
  assert.deepEqual(ids(activeViewers), ["viewer-1"]);
});

test("POST /api/admin-users creates an account with its effective permissions", async () => {
  const { env, router } = fixture();
  const adminId = await seedAdmin(env, { id: "admin-1", email: "admin@example.com" });
  const cookie = await createSession(env, adminId);

  const result = await call(env, router, "POST", "/api/admin-users", {
    cookie,
    body: {
      email: "  New.Admin@Example.COM ",
      name: "New Admin",
      roles: ["viewer"],
      grants: ["users.write"],
      password: PASSWORD,
    },
  });

  assert.equal(result.status, 201);
  const created = result.json as AdminUserListItem;
  assert.equal(created.email, "new.admin@example.com");
  assert.equal(created.name, "New Admin");
  assert.deepEqual(created.roles, ["viewer"]);
  assert.deepEqual(created.grants, ["users.write"]);
  assert.ok(created.permissions.includes("users.read"));
  assert.ok(created.permissions.includes("users.write"));
  assert.equal(created.permissions.includes("admin-users.write"), false);
  assert.equal(created.isActive, true);
  assert.doesNotMatch(result.text, /pbkdf2/i);

  // The new account can sign in and lands on the same effective permissions.
  const login = await call(env, router, "POST", "/api/login", {
    body: { email: "new.admin@example.com", password: PASSWORD },
  });
  assert.equal(login.status, 200);
  assert.deepEqual((login.json as LoginResponse).user.permissions, created.permissions);
});

test("POST /api/admin-users rejects a duplicate email in another case", async () => {
  const { env, router } = fixture();
  const adminId = await seedAdmin(env, { id: "admin-1", email: "admin@example.com" });
  const cookie = await createSession(env, adminId);

  const result = await call(env, router, "POST", "/api/admin-users", {
    cookie,
    body: { email: "ADMIN@Example.com", name: "Copy", roles: ["viewer"], password: PASSWORD },
  });

  assert.equal(result.status, 409);
  assert.deepEqual(result.json, { error: "An admin with this email already exists" });
});

test("POST /api/admin-users rejects a password below the minimum", async () => {
  const { env, router } = fixture();
  const adminId = await seedAdmin(env, { id: "admin-1", email: "admin@example.com" });
  const cookie = await createSession(env, adminId);

  const result = await call(env, router, "POST", "/api/admin-users", {
    cookie,
    body: { email: "new@example.com", name: "New", roles: ["viewer"], password: "short" },
  });

  assert.equal(result.status, 400);
  assert.equal(errorOf(result), `Password must be at least ${MIN_PASSWORD_LENGTH} characters`);
});

test("PUT /api/admin-users/<own id> refuses a role change but allows the profile", async () => {
  const { env, router } = fixture();
  const adminId = await seedAdmin(env, { id: "admin-1", email: "admin@example.com", name: "Ada" });
  await seedAdmin(env, { id: "admin-2", email: "second@example.com", name: "Bea" });
  const cookie = await createSession(env, adminId);

  const roles = await call(env, router, "PUT", "/api/admin-users/admin-1", {
    cookie,
    body: { roles: ["viewer"] },
  });
  assert.equal(roles.status, 400);
  assert.equal(errorOf(roles), "You cannot change your own roles");

  const grants = await call(env, router, "PUT", "/api/admin-users/admin-1", {
    cookie,
    body: { grants: ["users.write"] },
  });
  assert.equal(grants.status, 400);
  assert.equal(errorOf(grants), "You cannot change your own permissions");

  const deactivate = await call(env, router, "PUT", "/api/admin-users/admin-1", {
    cookie,
    body: { isActive: false },
  });
  assert.equal(deactivate.status, 400);
  assert.equal(errorOf(deactivate), "You cannot deactivate your own account");

  const profile = await call(env, router, "PUT", "/api/admin-users/admin-1", {
    cookie,
    body: { name: "Ada Lovelace", email: "ada.lovelace@example.com" },
  });
  assert.equal(profile.status, 200);
  const updated = profile.json as AdminUserListItem;
  assert.equal(updated.name, "Ada Lovelace");
  assert.equal(updated.email, "ada.lovelace@example.com");
  assert.deepEqual(updated.roles, ["admin"]);
});

test("PUT deactivating a viewer account ends its session", async () => {
  const { env, router } = fixture();
  const adminId = await seedAdmin(env, { id: "admin-1", email: "admin@example.com" });
  const viewerId = await seedAdmin(env, { id: "viewer-1", email: "viewer@example.com", roles: ["viewer"] });
  const adminCookie = await createSession(env, adminId);
  const viewerCookie = await createSession(env, viewerId);

  const before = await call(env, router, "GET", "/api/me", { cookie: viewerCookie });
  assert.equal(before.status, 200);

  const result = await call(env, router, "PUT", "/api/admin-users/viewer-1", {
    cookie: adminCookie,
    body: { isActive: false },
  });
  assert.equal(result.status, 200);
  assert.equal((result.json as AdminUserListItem).isActive, false);

  const after = await call(env, router, "GET", "/api/me", { cookie: viewerCookie });
  assert.equal(after.status, 401);
  assert.deepEqual(after.json, { error: "Unauthorized" });
});

test("PUT lets another admin deactivate a co-manager and keeps the caller", async () => {
  const { env, router } = fixture();
  const adminId = await seedAdmin(env, { id: "admin-1", email: "admin@example.com" });
  const otherId = await seedAdmin(env, { id: "admin-2", email: "second@example.com" });
  const adminCookie = await createSession(env, adminId);
  const otherCookie = await createSession(env, otherId);

  const result = await call(env, router, "PUT", "/api/admin-users/admin-2", {
    cookie: adminCookie,
    body: { isActive: false },
  });
  assert.equal(result.status, 200);
  assert.equal((result.json as AdminUserListItem).isActive, false);

  // The caller still manages the back office, the deactivated manager does not.
  const list = await call(env, router, "GET", "/api/admin-users", { cookie: adminCookie });
  assert.equal(list.status, 200);
  assert.equal((await call(env, router, "GET", "/api/me", { cookie: otherCookie })).status, 401);
});

test("PUT refuses to deactivate the only manager that is left", async () => {
  const { env, router } = fixture();
  const targetId = await seedAdmin(env, { id: "admin-1", email: "admin@example.com" });
  // A caller whose account row holds no manager role, so the target is the last one.
  await seedAdmin(env, { id: "admin-2", email: "second@example.com", roles: ["viewer"] });

  const result = await callHandler(
    env,
    router,
    "PUT",
    `/api/admin-users/${targetId}`,
    managerAuth("admin-2"),
    { body: { isActive: false } },
  );

  assert.equal(result.status, 409);
  assert.equal(errorOf(result), "At least one active admin must keep admin user management");

  // The account is untouched.
  const row = (await callHandler(
    env,
    router,
    "GET",
    `/api/admin-users/${targetId}`,
    managerAuth("admin-2"),
  )).json as AdminUserListItem;
  assert.equal(row.isActive, true);
});

test("PUT refuses to strip the management from the only manager", async () => {
  const { env, router } = fixture();
  const targetId = await seedAdmin(env, { id: "admin-1", email: "admin@example.com" });

  const result = await callHandler(
    env,
    router,
    "PUT",
    `/api/admin-users/${targetId}`,
    managerAuth("admin-2"),
    { body: { roles: ["viewer"] } },
  );

  assert.equal(result.status, 409);
  assert.equal(errorOf(result), "At least one active admin must keep admin user management");
});

test("DELETE /api/admin-users/<own id> answers 400", async () => {
  const { env, router } = fixture();
  const adminId = await seedAdmin(env, { id: "admin-1", email: "admin@example.com" });
  const cookie = await createSession(env, adminId);

  const result = await call(env, router, "DELETE", "/api/admin-users/admin-1", { cookie });
  assert.equal(result.status, 400);
  assert.equal(errorOf(result), "You cannot delete your own account");
});

test("DELETE removes another account", async () => {
  const { env, router } = fixture();
  const adminId = await seedAdmin(env, { id: "admin-1", email: "admin@example.com" });
  const viewerId = await seedAdmin(env, { id: "viewer-1", email: "viewer@example.com", roles: ["viewer"] });
  const cookie = await createSession(env, adminId);
  const viewerCookie = await createSession(env, viewerId);

  const result = await call(env, router, "DELETE", "/api/admin-users/viewer-1", { cookie });
  assert.equal(result.status, 200);
  assert.deepEqual(result.json, { success: true });

  const list = await call(env, router, "GET", "/api/admin-users", { cookie });
  assert.deepEqual(ids(list), ["admin-1"]);
  assert.equal((await call(env, router, "GET", "/api/me", { cookie: viewerCookie })).status, 401);
});

test("DELETE removes a co-manager while the caller keeps the management", async () => {
  const { env, router } = fixture();
  const adminId = await seedAdmin(env, { id: "admin-1", email: "admin@example.com" });
  await seedAdmin(env, { id: "admin-2", email: "second@example.com" });
  const cookie = await createSession(env, adminId);

  const result = await call(env, router, "DELETE", "/api/admin-users/admin-2", { cookie });
  assert.equal(result.status, 200);
  assert.deepEqual(result.json, { success: true });
  assert.deepEqual(ids(await call(env, router, "GET", "/api/admin-users", { cookie })), ["admin-1"]);
});

test("DELETE refuses to remove the only manager that is left", async () => {
  const { env, router } = fixture();
  const targetId = await seedAdmin(env, { id: "admin-1", email: "admin@example.com" });
  await seedAdmin(env, { id: "admin-2", email: "second@example.com", roles: ["viewer"] });

  const result = await callHandler(
    env,
    router,
    "DELETE",
    `/api/admin-users/${targetId}`,
    managerAuth("admin-2"),
  );

  assert.equal(result.status, 409);
  assert.equal(errorOf(result), "At least one active admin must keep admin user management");
});

test("POST /api/admin-users/<other id>/password resets the password and the session", async () => {
  const { env, router } = fixture();
  const adminId = await seedAdmin(env, { id: "admin-1", email: "admin@example.com" });
  const viewerId = await seedAdmin(env, { id: "viewer-1", email: "viewer@example.com", roles: ["viewer"] });
  const cookie = await createSession(env, adminId);
  const viewerCookie = await createSession(env, viewerId);

  const result = await call(env, router, "POST", "/api/admin-users/viewer-1/password", {
    cookie,
    body: { password: "new-password-123" },
  });
  assert.equal(result.status, 200);
  assert.deepEqual(result.json, { success: true });

  assert.equal((await call(env, router, "GET", "/api/me", { cookie: viewerCookie })).status, 401);

  const login = await call(env, router, "POST", "/api/login", {
    body: { email: "viewer@example.com", password: "new-password-123" },
  });
  assert.equal(login.status, 200);
});

test("POST /api/admin-users/<own id>/password answers 400", async () => {
  const { env, router } = fixture();
  const adminId = await seedAdmin(env, { id: "admin-1", email: "admin@example.com" });
  const cookie = await createSession(env, adminId);

  const result = await call(env, router, "POST", "/api/admin-users/admin-1/password", {
    cookie,
    body: { password: "new-password-123" },
  });
  assert.equal(result.status, 400);
  assert.equal(errorOf(result), "Change your own password from the account page");
});

test("POST /api/login returns the effective permissions of an active admin", async () => {
  const { env, router } = fixture();
  await seedAdmin(env, { id: "admin-1", email: "admin@example.com", name: "Ada", roles: ["admin"] });

  const result = await call(env, router, "POST", "/api/login", {
    body: { email: "ADMIN@example.com", password: PASSWORD },
  });
  assert.equal(result.status, 200);
  const body = result.json as LoginResponse;
  assert.equal(body.success, true);
  assert.equal(body.user.email, "admin@example.com");
  assert.ok(body.user.permissions.includes("admin-users.write"));
  assert.doesNotMatch(result.text, /pbkdf2/i);
});

test("POST /api/login rejects an inactive account", async () => {
  const { env, router } = fixture();
  await seedAdmin(env, { id: "admin-1", email: "admin@example.com", isActive: false });

  const result = await call(env, router, "POST", "/api/login", {
    body: { email: "admin@example.com", password: PASSWORD },
  });
  assert.equal(result.status, 401);
  assert.equal(errorOf(result), "User account is inactive");
});

test("a viewer lists product users but cannot edit them", async () => {
  const { env, router } = fixture();
  const viewerId = await seedAdmin(env, { id: "viewer-1", email: "viewer@example.com", roles: ["viewer"] });
  const cookie = await createSession(env, viewerId);

  const list = await call(env, router, "POST", "/api/users", { cookie, body: {} });
  assert.equal(list.status, 200);
  assert.deepEqual((list.json as { users: unknown[] }).users, []);

  const edit = await call(env, router, "PUT", "/api/user/2abc", { cookie, body: { name: "Nope" } });
  assert.equal(edit.status, 403);
  assert.match(errorOf(edit), /Missing permission: users\.write/);
});
