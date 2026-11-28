import { withAuth } from "@/server/requireAuthMiddleware";
import { searchUsers } from "@/server/users";
import { createFileRoute } from "@tanstack/react-router";
import { json } from "@tanstack/react-start";

export const Route = createFileRoute("/api/users/search")({
  server: {
    handlers: {
      GET: withAuth(async ({ request }) => {
        try {
          const url = new URL(request.url);
          const query = url.searchParams.get("q") || "";
          const limit = parseInt(url.searchParams.get("limit") || "10", 10);

          const result = await searchUsers(query, limit);

          return json(result);
        } catch (error) {
          console.error("Error in /api/users/search:", error);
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