import { withAuth } from "@/server/requireAuthMiddleware";
import { getUsersList, UserListFilters } from "@/server/users";
import { createFileRoute } from "@tanstack/react-router";
import { json } from "@tanstack/react-start";

export const Route = createFileRoute("/api/users")({
  server: {
    handlers: {
      POST: withAuth(async ({ request }) => {
        try {
          const { page = 1, pageSize = 20, filters } = await request.json();

          const result = await getUsersList(
            page,
            pageSize,
            filters as UserListFilters
          );

          return json(result);
        } catch (error) {
          console.error("Error in /api/users:", error);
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
