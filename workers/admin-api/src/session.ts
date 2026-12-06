/**
 * Admin sessions.
 *
 * The browser holds one `session` cookie: `<sessionId>.<hmac-sha256(base64url)>`,
 * signed with SESSION_SECRET. The session row lives in the control database
 * table `admin_sessions` with a 24 hour sliding expiry - every successful
 * validation pushes `expires_at` forward, like the old Mongo session did.
 */
import type { Env } from "./env.ts";
import { base64UrlToBytes, bytesToBase64Url, utf8Bytes } from "./base64.ts";
import { controlExec, controlQueryOne } from "./d1.ts";
import { findAdminById, mapAdminUser } from "./auth.ts";
import type { AdminUser } from "./auth.ts";

export const SESSION_COOKIE_NAME = "session";
export const SESSION_DURATION_MS = 24 * 60 * 60 * 1000;
const SESSION_ID_BYTES = 32;

interface SessionRow {
  id: string;
  admin_user_id: string;
  expires_at: number;
}

let hmacKeyCache: { secret: string; key: CryptoKey } | null = null;

async function hmacKey(secret: string): Promise<CryptoKey> {
  if (hmacKeyCache !== null && hmacKeyCache.secret === secret) {
    return hmacKeyCache.key;
  }
  const key = await crypto.subtle.importKey("raw", utf8Bytes(secret), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
    "verify",
  ]);
  hmacKeyCache = { secret, key };
  return key;
}

function newSessionId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(SESSION_ID_BYTES));
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** `<sessionId>.<signature>`, the value of the `session` cookie. */
export async function signSessionId(secret: string, sessionId: string): Promise<string> {
  const key = await hmacKey(secret);
  const signature = await crypto.subtle.sign("HMAC", key, utf8Bytes(sessionId));
  return `${sessionId}.${bytesToBase64Url(new Uint8Array(signature))}`;
}

/** Verify the cookie signature; returns the session id or null. */
export async function verifySessionToken(secret: string, token: string): Promise<string | null> {
  const separator = token.lastIndexOf(".");
  if (separator <= 0 || separator === token.length - 1) {
    return null;
  }
  const sessionId = token.slice(0, separator);
  if (!/^[0-9a-f]{64}$/.test(sessionId)) {
    return null;
  }
  const signature = base64UrlToBytes(token.slice(separator + 1));
  if (signature === null) {
    return null;
  }
  try {
    const key = await hmacKey(secret);
    const valid = await crypto.subtle.verify("HMAC", key, signature, utf8Bytes(sessionId));
    return valid ? sessionId : null;
  } catch {
    return null;
  }
}

export function readCookie(cookieHeader: string | null, name: string): string | null {
  if (cookieHeader === null || cookieHeader.length === 0) {
    return null;
  }
  for (const part of cookieHeader.split(";")) {
    const [cookieName, ...rest] = part.trim().split("=");
    if (cookieName === name) {
      return rest.join("=");
    }
  }
  return null;
}

export function buildSessionCookie(token: string, secure: boolean): string {
  const attributes = [
    `${SESSION_COOKIE_NAME}=${token}`,
    "HttpOnly",
    "SameSite=Strict",
    "Path=/",
    `Max-Age=${Math.floor(SESSION_DURATION_MS / 1000)}`,
  ];
  if (secure) {
    attributes.push("Secure");
  }
  return attributes.join("; ");
}

export function buildClearedSessionCookie(secure: boolean): string {
  const attributes = [`${SESSION_COOKIE_NAME}=`, "HttpOnly", "SameSite=Strict", "Path=/", "Max-Age=0"];
  if (secure) {
    attributes.push("Secure");
  }
  return attributes.join("; ");
}

/** localhost and 127.0.0.1 run over http, so the cookie must not carry Secure there. */
export function isSecureRequest(url: URL): boolean {
  const hostname = url.hostname;
  const isLocal =
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "[::1]" ||
    hostname.endsWith(".localhost");
  return !isLocal;
}

/** Insert a session row and return the signed cookie value. */
export async function createSession(env: Env, adminUserId: string): Promise<string> {
  const sessionId = newSessionId();
  const now = Date.now();
  await controlExec(
    env,
    "INSERT INTO admin_sessions (id, admin_user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
    [sessionId, adminUserId, now, now + SESSION_DURATION_MS],
  );
  // Opportunistic cleanup keeps the table small without a cron trigger.
  await controlExec(env, "DELETE FROM admin_sessions WHERE expires_at < ?", [now]);
  return signSessionId(env.SESSION_SECRET, sessionId);
}

/** Validate the cookie, slide the expiry and return the admin user. */
export async function validateSession(env: Env, token: string): Promise<AdminUser | null> {
  const sessionId = await verifySessionToken(env.SESSION_SECRET, token);
  if (sessionId === null) {
    return null;
  }

  const now = Date.now();
  const session = await controlQueryOne<SessionRow>(
    env,
    "SELECT id, admin_user_id, expires_at FROM admin_sessions WHERE id = ? AND expires_at > ?",
    [sessionId, now],
  );
  if (session === null) {
    return null;
  }

  const row = await findAdminById(env, String(session.admin_user_id));
  if (row === null) {
    await destroySession(env, sessionId);
    return null;
  }
  const user = mapAdminUser(row);
  if (!user.isActive) {
    await destroySession(env, sessionId);
    return null;
  }

  await controlExec(env, "UPDATE admin_sessions SET expires_at = ? WHERE id = ?", [
    now + SESSION_DURATION_MS,
    sessionId,
  ]);
  return user;
}

/** Sign an admin user out everywhere; used when an account is deactivated or reset. */
export async function destroySessionsForAdmin(env: Env, adminUserId: string): Promise<void> {
  await controlExec(env, "DELETE FROM admin_sessions WHERE admin_user_id = ?", [adminUserId]);
}

/** Delete a session by cookie value or raw session id. */
export async function destroySession(env: Env, sessionOrToken: string): Promise<void> {
  const sessionId = sessionOrToken.includes(".")
    ? await verifySessionToken(env.SESSION_SECRET, sessionOrToken)
    : sessionOrToken;
  if (sessionId === null) {
    return;
  }
  await controlExec(env, "DELETE FROM admin_sessions WHERE id = ?", [sessionId]);
}
