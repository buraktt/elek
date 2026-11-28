import { withAuth } from "@/server/requireAuthMiddleware";
import { getIdentity, updateIdentity, deleteIdentity } from "@/server/users";
import { createFileRoute } from "@tanstack/react-router";
import { json } from "@tanstack/react-start";

export const Route = createFileRoute("/api/identity/$identityId")({
  server: {
    handlers: {
      GET: withAuth(async ({ params }) => {
        try {
          const { identityId } = params;
          const identity = await getIdentity(identityId);

          return json(identity);
        } catch (error) {
          console.error("Error in GET /api/identity/$identityId:", error);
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

      PUT: withAuth(async ({ params, request }) => {
        try {
          const { identityId } = params;
          const updateData = await request.json();

          const identity = await updateIdentity(identityId, updateData);

          return json(identity);
        } catch (error) {
          console.error("Error in PUT /api/identity/$identityId:", error);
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

      DELETE: withAuth(async ({ params }) => {
        try {
          const { identityId } = params;
          await deleteIdentity(identityId);

          return json({ success: true });
        } catch (error) {
          console.error("Error in DELETE /api/identity/$identityId:", error);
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
