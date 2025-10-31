import { getCategoriesList } from "@/server/categories";
import { withAuth } from "@/server/requireAuthMiddleware";
import { createFileRoute } from "@tanstack/react-router";
import { json } from "@tanstack/react-start";

export const Route = createFileRoute("/api/questions/categories")({
  server: {
    handlers: {
      GET: withAuth(async () => {
        try {
          const categoriesResponse = await getCategoriesList(1, 1000); // Get all categories
          const categories = categoriesResponse.categories.map(
            (cat) => cat.label
          );
          return json(categories);
        } catch (error) {
          console.error("Error in /api/questions/categories:", error);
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
