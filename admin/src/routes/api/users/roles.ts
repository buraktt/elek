import { withAuth } from "@/server/requireAuthMiddleware";
import { getAvailableRoles } from "@/server/users";
import { createFileRoute } from "@tanstack/react-router";
import { json } from "@tanstack/react-start";

export const Route = createFileRoute("/api/users/roles")({
  server: {
    handlers: {
      GET: withAuth(async () => {
        try {
          const roles = await getAvailableRoles();
          return json(roles);
        } catch (error) {
          console.error("Error in /api/users/roles:", error);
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
      }),
    },
  },
});
