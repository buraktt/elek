import { authenticateUser } from "@/server/auth";
import { createSession } from "@/server/session";
import { createFileRoute } from "@tanstack/react-router";
import { json } from "@tanstack/react-start";

export const Route = createFileRoute("/api/login")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const { email, password } = await request.json();

          if (!email || !password) {
            return json({ error: "Email and password are required" }, { status: 400 });
          }

          console.log("Login attempt for email:", email);
          const result = await authenticateUser(email, password);
          console.log(
            "Authentication result:",
            result.success ? "SUCCESS" : "FAILED",
            result.error
          );

          if (!result.success) {
            return json({ error: result.error || "Authentication failed" }, { status: 401 });
          }

          // Create session
          const sessionId = await createSession(result.user!._id);

          // Set HTTP-only cookie
          const isProduction = process.env.NODE_ENV === 'production'
          const cookieOptions = `session=${sessionId}; HttpOnly; ${isProduction ? 'Secure; ' : ''}SameSite=Strict; Path=/; Max-Age=${24 * 60 * 60}`
          
          const response = json({ success: true, user: result.user }, {
            status: 200,
            headers: {
              "Set-Cookie": cookieOptions,
            },
          });

          return response;
        } catch (error) {
          console.error("Error in login:", error);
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