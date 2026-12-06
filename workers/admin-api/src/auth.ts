/**
 * Admin accounts and password hashing.
 *
 * Admin accounts live in the control database table `admin_users`. Passwords
 * are PBKDF2-SHA256 through WebCrypto, stored as:
 *
 *   pbkdf2-sha256$<iterations>$<salt base64>$<hash base64>
 *
 * The old admin used bcrypt, which WebCrypto cannot compute; the stored format
 * names its algorithm so a hash can be replaced without a schema change.
 */
import type { Env } from "./env.ts";
import { base64ToBytes, bytesToBase64 } from "./base64.ts";
import { controlExec, controlQueryAll, controlQueryOne } from "./d1.ts";
import { permissionsForRoles } from "./permissions.ts";

export const PASSWORD_HASH_PREFIX = "pbkdf2-sha256";
// Workers WebCrypto rejects PBKDF2 above 100000 iterations.
export const PBKDF2_ITERATIONS = 100_000;
export const PBKDF2_SALT_BYTES = 16;
export const PBKDF2_HASH_BYTES = 32;

/** The signed-in admin as the SPA sees it. `permissions` is the effective set. */
export interface AdminUser {
  _id: string;
  email: string;
  name: string;
  roles: string[];
  /** Extra permissions granted on top of the roles (`admin_user_permissions`). */
  grants: string[];
  /** Union of the role bundles and `grants`, in catalog order. */
  permissions: string[];
  isActive: boolean;
}

export interface AdminUserRow {
  id: string;
  email: string;
  name: string;
  password_hash: string;
  roles: string;
  is_active: number;
  /** Comma-joined `admin_user_permissions.permission` of the account. */
  permission_grants: string | null;
  created_at: number;
  updated_at: number;
}

const ADMIN_USER_COLUMNS =
  "u.id, u.email, u.name, u.password_hash, u.roles, u.is_active, u.created_at, u.updated_at, " +
  "(SELECT group_concat(p.permission, ',') FROM admin_user_permissions p WHERE p.admin_user_id = u.id) AS permission_grants";

export interface ParsedPasswordHash {
  iterations: number;
  salt: Uint8Array;
  hash: Uint8Array;
}

function passwordKey(password: string): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
}

export async function derivePasswordHash(
  password: string,
  salt: Uint8Array,
  iterations: number,
  lengthBytes = PBKDF2_HASH_BYTES,
): Promise<Uint8Array> {
  const key = await passwordKey(password);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
    key,
    lengthBytes * 8,
  );
  return new Uint8Array(bits);
}

export function formatPasswordHash(iterations: number, salt: Uint8Array, hash: Uint8Array): string {
  return [PASSWORD_HASH_PREFIX, String(iterations), bytesToBase64(salt), bytesToBase64(hash)].join("$");
}

export function parsePasswordHash(stored: string): ParsedPasswordHash | null {
  const parts = stored.split("$");
  if (parts.length !== 4) {
    return null;
  }
  const [prefix, iterationsText, saltText, hashText] = parts;
  if (prefix !== PASSWORD_HASH_PREFIX || iterationsText === undefined || saltText === undefined || hashText === undefined) {
    return null;
  }
  const iterations = Number.parseInt(iterationsText, 10);
  if (!Number.isFinite(iterations) || iterations < 1) {
    return null;
  }
  let salt: Uint8Array;
  let hash: Uint8Array;
  try {
    salt = base64ToBytes(saltText);
    hash = base64ToBytes(hashText);
  } catch {
    return null;
  }
  if (salt.length === 0 || hash.length === 0) {
    return null;
  }
  return { iterations, salt, hash };
}

/** Constant-time byte comparison; both inputs are compared in full. */
export function timingSafeEqual(left: Uint8Array, right: Uint8Array): boolean {
  const length = Math.max(left.length, right.length);
  let difference = left.length === right.length ? 0 : 1;
  for (let i = 0; i < length; i += 1) {
    difference |= (left[i] ?? 0) ^ (right[i] ?? 0);
  }
  return difference === 0;
}

export interface HashOptions {
  iterations?: number;
  salt?: Uint8Array;
}

export async function hashPassword(password: string, options: HashOptions = {}): Promise<string> {
  const iterations = options.iterations ?? PBKDF2_ITERATIONS;
  const salt = options.salt ?? crypto.getRandomValues(new Uint8Array(PBKDF2_SALT_BYTES));
  const hash = await derivePasswordHash(password, salt, iterations);
  return formatPasswordHash(iterations, salt, hash);
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parsed = parsePasswordHash(stored);
  if (parsed === null) {
    // Unknown format (for example a leftover bcrypt hash) never authenticates.
    return false;
  }
  const candidate = await derivePasswordHash(password, parsed.salt, parsed.iterations, parsed.hash.length);
  return timingSafeEqual(candidate, parsed.hash);
}

export function parseRoles(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter((role): role is string => typeof role === "string");
  }
  if (typeof value !== "string" || value.trim().length === 0) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(value);
    if (Array.isArray(parsed)) {
      return parsed.filter((role): role is string => typeof role === "string");
    }
  } catch {
    return [];
  }
  return [];
}

/** Parse the comma-joined grants column. */
export function parseGrants(value: unknown): string[] {
  if (typeof value !== "string" || value.length === 0) {
    return [];
  }
  return value
    .split(",")
    .map((grant) => grant.trim())
    .filter((grant) => grant.length > 0);
}

/** The SPA user shape; permissions are resolved from roles and grants. */
export function mapAdminUser(row: AdminUserRow): AdminUser {
  const roles = parseRoles(row.roles);
  const grants = parseGrants(row.permission_grants);
  return {
    _id: String(row.id),
    email: row.email ?? "",
    name: row.name ?? "",
    roles,
    grants,
    permissions: permissionsForRoles(roles, grants),
    isActive: row.is_active === 1 || row.is_active === undefined,
  };
}

export async function findAdminByEmail(env: Env, email: string): Promise<AdminUserRow | null> {
  return controlQueryOne<AdminUserRow>(
    env,
    `SELECT ${ADMIN_USER_COLUMNS} FROM admin_users u WHERE lower(u.email) = lower(?)`,
    [email],
  );
}

export async function findAdminById(env: Env, id: string): Promise<AdminUserRow | null> {
  return controlQueryOne<AdminUserRow>(env, `SELECT ${ADMIN_USER_COLUMNS} FROM admin_users u WHERE u.id = ?`, [id]);
}

/** Every back-office account, newest first; the list is small, so the SPA pages it in memory. */
export async function listAdminUserRows(env: Env): Promise<AdminUserRow[]> {
  return controlQueryAll<AdminUserRow>(
    env,
    `SELECT ${ADMIN_USER_COLUMNS} FROM admin_users u ORDER BY lower(u.email) ASC`,
  );
}

export interface NewAdminUser {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  roles: string[];
  grants: string[];
}

export async function insertAdminUser(env: Env, user: NewAdminUser): Promise<void> {
  const now = Date.now();
  await controlExec(
    env,
    "INSERT INTO admin_users (id, email, name, password_hash, roles, is_active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 1, ?, ?)",
    [user.id, user.email, user.name, user.passwordHash, JSON.stringify(user.roles), now, now],
  );
  await replaceAdminUserGrants(env, user.id, user.grants);
}

export interface AdminUserChanges {
  email?: string;
  name?: string;
  roles?: string[];
  grants?: string[];
  isActive?: boolean;
}

export async function updateAdminUser(env: Env, id: string, changes: AdminUserChanges): Promise<void> {
  const assignments: string[] = [];
  const params: (string | number)[] = [];
  if (changes.email !== undefined) {
    assignments.push("email = ?");
    params.push(changes.email);
  }
  if (changes.name !== undefined) {
    assignments.push("name = ?");
    params.push(changes.name);
  }
  if (changes.roles !== undefined) {
    assignments.push("roles = ?");
    params.push(JSON.stringify(changes.roles));
  }
  if (changes.isActive !== undefined) {
    assignments.push("is_active = ?");
    params.push(changes.isActive ? 1 : 0);
  }
  assignments.push("updated_at = ?");
  params.push(Date.now());
  await controlExec(env, `UPDATE admin_users SET ${assignments.join(", ")} WHERE id = ?`, [...params, id]);
  if (changes.grants !== undefined) {
    await replaceAdminUserGrants(env, id, changes.grants);
  }
}

/** Make the grant rows equal to the list: insert the missing ones, delete the others. */
export async function replaceAdminUserGrants(env: Env, id: string, grants: string[]): Promise<void> {
  const existing = await controlQueryAll<{ permission: string }>(
    env,
    "SELECT permission FROM admin_user_permissions WHERE admin_user_id = ?",
    [id],
  );
  const existingKeys = new Set(existing.map((row) => row.permission));
  for (const grant of grants) {
    if (!existingKeys.has(grant)) {
      await controlExec(env, "INSERT INTO admin_user_permissions (admin_user_id, permission) VALUES (?, ?)", [
        id,
        grant,
      ]);
    }
  }
  for (const permission of existingKeys) {
    if (!grants.includes(permission)) {
      await controlExec(env, "DELETE FROM admin_user_permissions WHERE admin_user_id = ? AND permission = ?", [
        id,
        permission,
      ]);
    }
  }
}

export async function deleteAdminUser(env: Env, id: string): Promise<void> {
  await controlExec(env, "DELETE FROM admin_user_permissions WHERE admin_user_id = ?", [id]);
  await controlExec(env, "DELETE FROM admin_sessions WHERE admin_user_id = ?", [id]);
  await controlExec(env, "DELETE FROM admin_users WHERE id = ?", [id]);
}

/** A 40 hex character id, the same shape as the other control-plane rows. */
export function newAdminUserId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(20));
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function updateAdminPassword(env: Env, id: string, passwordHash: string): Promise<void> {
  await controlExec(env, "UPDATE admin_users SET password_hash = ?, updated_at = ? WHERE id = ?", [
    passwordHash,
    Date.now(),
    id,
  ]);
}

export interface AdminAuthentication {
  success: boolean;
  user?: AdminUser;
  error?: string;
}

/** Mirrors `authenticateUser` from the old admin server. */
export async function authenticateAdmin(env: Env, email: string, password: string): Promise<AdminAuthentication> {
  const row = await findAdminByEmail(env, email);
  if (row === null) {
    return { success: false, error: "Invalid email or password" };
  }

  const user = mapAdminUser(row);
  if (!user.isActive) {
    return { success: false, error: "User account is inactive" };
  }
  if (user.permissions.length === 0) {
    return { success: false, error: "User account has no permissions" };
  }

  const valid = await verifyPassword(password, row.password_hash);
  if (!valid) {
    return { success: false, error: "Invalid email or password" };
  }
  return { success: true, user };
}
