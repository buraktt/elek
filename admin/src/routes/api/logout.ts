import { destroySession } from "@/server/session";
import { createFileRoute } from "@tanstack/react-router";
import { json } from "@tanstack/react-start";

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

export const Route = createFileRoute("/api/logout")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const cookieHeader = request.headers.get("cookie") || "";
          const cookies = parseCookies(cookieHeader);
          const sessionId = cookies.session;

          if (sessionId) {
            // Destroy the session in database
            await destroySession(sessionId);
          }

          // Clear the session cookie
          const isProduction = process.env.NODE_ENV === "production";
          const cookieOptions = `session=; HttpOnly; ${
            isProduction ? "Secure; " : ""
          }SameSite=Strict; Path=/; Max-Age=0`;

          const response = json(
            { success: true },
            {
              status: 200,
              headers: {
                "Set-Cookie": cookieOptions,
              },
            }
          );

          return response;
        } catch (error) {
          console.error("Error in logout:", error);
          return json(
            {
              error:
                error instanceof Error
                  ? error.message
                  : "Internal server error",
            },
            { status: 500 }
          );
        }
      },
    },
  },
});
