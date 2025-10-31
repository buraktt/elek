import { getCategoriesList, CategoryListFilters } from "@/server/categories";
import { requireAuth } from "@/server/requireAuth";
import { createFileRoute } from "@tanstack/react-router";
import { json } from "@tanstack/react-start";

export const Route = createFileRoute("/api/categories")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          // Require authentication
          const authUser = await requireAuth(request as Request);
          if (!authUser) {
            return json({ error: "Unauthorized" }, { status: 401 });
          }

          const { page = 1, pageSize = 20, filters } = await request.json();

          const result = await getCategoriesList(
            page,
            pageSize,
            filters as CategoryListFilters
          );

          return json(result);
        } catch (error) {
          console.error("Error in /api/categories:", error);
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