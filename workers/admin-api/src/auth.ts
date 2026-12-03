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
import { controlExec, controlQueryOne } from "./d1.ts";

export const PASSWORD_HASH_PREFIX = "pbkdf2-sha256";
export const PBKDF2_ITERATIONS = 210_000;
export const PBKDF2_SALT_BYTES = 16;
export const PBKDF2_HASH_BYTES = 32;

export interface AdminUser {
  _id: string;
  name: string;
  roles: string[];
  isActive: boolean;
}

export interface AdminUserRow {
  id: string;
  email: string;
  name: string;
  password_hash: string;
  roles: string;
  is_active: number;
}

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

/** The SPA user shape, identical to the old `formatUser`. */
export function mapAdminUser(row: AdminUserRow): AdminUser {
  return {
    _id: String(row.id),
    name: row.name ?? "",
    roles: parseRoles(row.roles),
    isActive: row.is_active === 1 || row.is_active === undefined,
  };
}

export async function findAdminByEmail(env: Env, email: string): Promise<AdminUserRow | null> {
  return controlQueryOne<AdminUserRow>(
    env,
    "SELECT id, email, name, password_hash, roles, is_active FROM admin_users WHERE lower(email) = lower(?)",
    [email],
  );
}

export async function findAdminById(env: Env, id: string): Promise<AdminUserRow | null> {
  return controlQueryOne<AdminUserRow>(
    env,
    "SELECT id, email, name, password_hash, roles, is_active FROM admin_users WHERE id = ?",
    [id],
  );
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
  if (!user.roles.includes("admin")) {
    return { success: false, error: "Only users with admin role can login" };
  }

  const valid = await verifyPassword(password, row.password_hash);
  if (!valid) {
    return { success: false, error: "Invalid email or password" };
  }
  return { success: true, user };
}
