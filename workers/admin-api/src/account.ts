/**
 * /api/login, /api/logout and /api/change-password.
 *
 * Logged-in admin accounts moved from the tenant `identities` collection to the
 * control-plane `admin_users` table, so credentials are checked there; the
 * cookie and session behaviour is unchanged.
 */
import type { Router } from "./router.ts";
import { authenticateAdmin, findAdminById, hashPassword, updateAdminPassword, verifyPassword } from "./auth.ts";
import { errorResponse, jsonResponse, readJsonBody, stringValue } from "./http.ts";
import { withAuth } from "./require-auth.ts";
import {
  buildClearedSessionCookie,
  buildSessionCookie,
  createSession,
  destroySession,
  isSecureRequest,
  readCookie,
  SESSION_COOKIE_NAME,
} from "./session.ts";

export function register(router: Router): void {
  router.post("/api/login", async (ctx) => {
    const body = await readJsonBody(ctx.request);
    const email = stringValue(body.email) ?? "";
    const password = stringValue(body.password) ?? "";

    if (email.length === 0 || password.length === 0) {
      return errorResponse(400, "Email and password are required");
    }

    const result = await authenticateAdmin(ctx.env, email, password);
    if (!result.success || result.user === undefined) {
      return errorResponse(401, result.error ?? "Authentication failed");
    }

    const token = await createSession(ctx.env, result.user._id);
    return jsonResponse(
      { success: true, user: result.user },
      { headers: { "set-cookie": buildSessionCookie(token, isSecureRequest(ctx.url)) } },
    );
  });

  router.post("/api/logout", async (ctx) => {
    const token = readCookie(ctx.request.headers.get("cookie"), SESSION_COOKIE_NAME);
    if (token !== null && token.length > 0) {
      await destroySession(ctx.env, token);
    }
    return jsonResponse(
      { success: true },
      { headers: { "set-cookie": buildClearedSessionCookie(isSecureRequest(ctx.url)) } },
    );
  });

  router.post(
    "/api/change-password",
    withAuth(async (ctx, auth) => {
      const body = await readJsonBody(ctx.request);
      const currentPassword = stringValue(body.currentPassword) ?? "";
      const newPassword = stringValue(body.newPassword) ?? "";
      if (currentPassword.length === 0 || newPassword.length === 0) {
        return errorResponse(400, "Both current and new passwords are required");
      }

      const row = await findAdminById(ctx.env, auth._id);
      if (row === null) {
        return errorResponse(404, "Admin account not found");
      }

      const valid = await verifyPassword(currentPassword, row.password_hash);
      if (!valid) {
        // 400, not 401: the SPA shows the message instead of dropping the session.
        return errorResponse(400, "Current password is incorrect");
      }

      const hash = await hashPassword(newPassword);
      await updateAdminPassword(ctx.env, auth._id, hash);
      return jsonResponse({ success: true });
    }),
  );
}
