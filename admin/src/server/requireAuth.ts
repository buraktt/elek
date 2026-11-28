import { validateSession } from "./session";
import { getUser } from "./users";

/**
 * Server-side auth requirement helper for secure cookie-based authentication.
 *
 * This checks for an HTTP-only session cookie and validates the session exists
 * and hasn't expired. Returns the authenticated user if valid.
 */
export async function requireAuth(request: Request) {
  const cookieHeader = request.headers.get("cookie") || "";
  const cookies = parseCookies(cookieHeader);
  const sessionId = cookies.session;

  if (!sessionId) {
    return null;
  }

  try {
    const userId = await validateSession(sessionId);
    if (!userId) {
      return null;
    }

    const user = await getUser(userId);
    return user ?? null;
  } catch (e) {
    console.error("Error in requireAuth:", e);
    return null;
  }
}

function parseCookies(cookieHeader: string): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;

  cookieHeader.split(";").forEach((cookie) => {
    const [name, ...rest] = cookie.trim().split("=");
    if (name) {
      cookies[name] = rest.join("=");
    }
  });

  return cookies;
}
