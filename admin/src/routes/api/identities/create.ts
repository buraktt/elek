import { withAuth } from "@/server/requireAuthMiddleware";
import { createIdentity } from "@/server/users";
import { createFileRoute } from "@tanstack/react-router";
import { json } from "@tanstack/react-start";

export const Route = createFileRoute("/api/identities/create")({
  server: {
    handlers: {
      POST: withAuth(async ({ request }) => {
        try {
          const identityData = await request.json();
          const identity = await createIdentity(identityData);

          return json(identity, { status: 201 });
        } catch (error) {
          console.error("Error in POST /api/identities/create:", error);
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