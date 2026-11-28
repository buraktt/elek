import { getRefreshTokensList, RefreshTokenListFilters } from "@/server/refresh-tokens";
import { createFileRoute } from "@tanstack/react-router";
import { json } from "@tanstack/react-start";
import { withAuth } from "@/server/requireAuthMiddleware";

export const Route = createFileRoute("/api/refresh-tokens")({
  server: {
    handlers: {
      POST: withAuth(async ({ request }) => {
        try {
          const { page = 1, pageSize = 20, filters } = await request.json();

          const result = await getRefreshTokensList(
            page,
            pageSize,
            filters as RefreshTokenListFilters,
          );

          return json(result);
        } catch (error) {
          console.error("Error in /api/refresh-tokens:", error);
          return json(
            { error: error instanceof Error ? error.message : "Internal server error" },
            { status: 500 },
          );
        }
      }),
    },
  },
});
