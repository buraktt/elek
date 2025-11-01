import { withAuth } from "@/server/requireAuthMiddleware";
import { getAvailableProviders } from "@/server/users";
import { createFileRoute } from "@tanstack/react-router";
import { json } from "@tanstack/react-start";

export const Route = createFileRoute("/api/identities/providers")({
  server: {
    handlers: {
      GET: withAuth(async () => {
        try {
          const providers = await getAvailableProviders();
          return json(providers);
        } catch (error) {
          console.error("Error in GET /api/identities/providers:", error);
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
