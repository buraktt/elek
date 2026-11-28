import { withAuth } from "@/server/requireAuthMiddleware";
import { getVotesList, VoteListFilters } from "@/server/votes";
import { createFileRoute } from "@tanstack/react-router";
import { json } from "@tanstack/react-start";

export const Route = createFileRoute("/api/votes")({
  server: {
    handlers: {
      POST: withAuth(async ({ request }) => {
        try {
          const { page = 1, pageSize = 20, filters } = await request.json();

          const result = await getVotesList(page, pageSize, filters as VoteListFilters);

          return json(result);
        } catch (error) {
          console.error("Error in /api/votes:", error);
          return json(
            {
              error: error instanceof Error ? error.message : "Internal server error",
            },
            { status: 500 },
          );
        }
      }),
    },
  },
});
