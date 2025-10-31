import {
  CategoryListFilters,
  createCategory,
  getCategoriesList,
} from "@/server/categories";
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

          const requestBody = await request.json();

          // Check if this is a list request (has page/pageSize) or create request
          if (
            requestBody.page !== undefined ||
            requestBody.pageSize !== undefined
          ) {
            // Handle list request
            const { page = 1, pageSize = 20, filters } = requestBody;

            const result = await getCategoriesList(
              page,
              pageSize,
              filters as CategoryListFilters
            );

            return json(result);
          } else {
            // Handle create request
            const categoryData = requestBody;
            categoryData.createdBy = authUser._id; // Set createdBy to current user

            const newCategory = await createCategory(categoryData);
            return json(newCategory, { status: 201 });
          }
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
