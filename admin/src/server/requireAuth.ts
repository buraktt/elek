import { getUser } from "./users";

/**
 * Minimal server-side auth requirement helper for development.
 *
 * This checks for an Authorization: Bearer <userId> header or
 * an x-user-id header and verifies the user exists. In production you
 * should replace this with secure, HTTP-only cookies or JWTs.
 */
export async function requireAuth(request: Request) {
  const authHeader = request.headers.get("authorization") || "";
  const userIdHeader = request.headers.get("x-user-id") || "";

  let userId: string | null = null;

  if (authHeader.toLowerCase().startsWith("bearer ")) {
    userId = authHeader.slice(7).trim();
  } else if (userIdHeader) {
    userId = userIdHeader.trim();
  }

  if (!userId) {
    return null;
  }

  try {
    const user = await getUser(userId);
    return user ?? null;
  } catch (e) {
    console.error("Error in requireAuth:", e);
    return null;
  }
}
