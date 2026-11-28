import { withAuth } from "@/server/requireAuthMiddleware";
import { getUserIdentities } from "@/server/users";
import { createFileRoute } from "@tanstack/react-router";
import { json } from "@tanstack/react-start";

export const Route = createFileRoute("/api/user/$userId/identities")({
  server: {
    handlers: {
      GET: withAuth(async ({ params }) => {
        try {
          const { userId } = params;
          const identities = await getUserIdentities(userId);

          return json(identities);
        } catch (error) {
          console.error("Error in GET /api/user/$userId/identities:", error);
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
