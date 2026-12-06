/**
 * Session guard, ported from admin/src/server/requireAuth.ts.
 *
 * Every /api route except login and logout requires a valid session cookie and
 * answers 401 `{ "error": "Unauthorized" }` without one - the same response the
 * SPA's fetchWithAuth watches for to drop the local user.
 */
import type { Env } from "./env.ts";
import type { AdminUser } from "./auth.ts";
import type { PermissionKey } from "./permissions.ts";
import type { Handler, RouteContext } from "./router.ts";
import { errorResponse } from "./http.ts";
import { readCookie, validateSession, SESSION_COOKIE_NAME } from "./session.ts";

/** Routes that work without a session. */
export const PUBLIC_PATHS: ReadonlySet<string> = new Set(["/api/login", "/api/logout"]);

export function isPublicPath(pathname: string): boolean {
  const normalized = pathname.length > 1 && pathname.endsWith("/") ? pathname.replace(/\/+$/, "") : pathname;
  return PUBLIC_PATHS.has(normalized);
}

/** Resolve the authenticated admin user from the request cookie, or null. */
export async function currentAdmin(request: Request, env: Env): Promise<AdminUser | null> {
  const token = readCookie(request.headers.get("cookie"), SESSION_COOKIE_NAME);
  if (token === null || token.length === 0) {
    return null;
  }
  try {
    return await validateSession(env, token);
  } catch (error) {
    console.error("admin-api: session validation failed", error instanceof Error ? error.message : String(error));
    return null;
  }
}

export type AuthedHandler = (context: RouteContext, auth: AdminUser) => Promise<Response> | Response;

/**
 * Wrap a handler so it only runs with a valid session. `dispatch` already
 * resolved the cookie, so this only rejects a missing session.
 */
export function withAuth(handler: AuthedHandler): Handler {
  return async (context: RouteContext) => {
    const auth = context.auth;
    if (auth === null) {
      return errorResponse(401, "Unauthorized");
    }
    return handler(context, auth);
  };
}

/**
 * Wrap a handler so it runs only for a session whose effective permissions
 * include `permission`. A signed-in admin without it gets 403 and the SPA
 * renders the message, so the page keeps working for a viewer.
 *
 * Permissions are resolved on every request from the control database, so a
 * role or grant change applies to an open session without a new login.
 */
export function withPermission(permission: PermissionKey, handler: AuthedHandler): Handler {
  return withAuth(async (context, auth) => {
    if (!auth.permissions.includes(permission)) {
      return errorResponse(403, `Missing permission: ${permission}`);
    }
    return handler(context, auth);
  });
}
