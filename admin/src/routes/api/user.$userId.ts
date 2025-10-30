import { requireAuth } from "@/server/requireAuth";
import { getUser, updateUser } from "@/server/users";
import { createFileRoute } from "@tanstack/react-router";
import { json } from "@tanstack/react-start";

export const Route = createFileRoute("/api/user/$userId")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        try {
          // Require authentication
          const authUser = await requireAuth(request as Request);
          if (!authUser) {
            return json({ error: "Unauthorized" }, { status: 401 });
          }

          const { userId } = params;
          const user = await getUser(userId);

          if (!user) {
            return json({ error: "User not found" }, { status: 404 });
          }

          return json(user);
        } catch (error) {
          console.error("Error in GET /api/users/$userId:", error);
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
      PUT: async ({ request, params }) => {
        try {
          // Require authentication
          const authUser = await requireAuth(request as Request);
          if (!authUser) {
            return json({ error: "Unauthorized" }, { status: 401 });
          }

          const { userId } = params;
          const data = await request.json();

          const updated = await updateUser(userId, data);

          if (!updated) {
            return json({ error: "User not found" }, { status: 404 });
          }

          return json(updated);
        } catch (error) {
          console.error("Error in PUT /api/users/$userId:", error);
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
