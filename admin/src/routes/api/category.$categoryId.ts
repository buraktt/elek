import {
  deleteCategory,
  getCategory,
  updateCategory,
} from "@/server/categories";
import { withAuth } from "@/server/requireAuthMiddleware";
import { createFileRoute } from "@tanstack/react-router";
import { json } from "@tanstack/react-start";

export const Route = createFileRoute("/api/category/$categoryId")({
  server: {
    handlers: {
      GET: withAuth(async ({ params }) => {
        try {
          const { categoryId } = params;
          const category = await getCategory(categoryId);

          if (!category) {
            return json({ error: "Category not found" }, { status: 404 });
          }

          return json(category);
        } catch (error) {
          console.error("Error in GET /api/category/$categoryId:", error);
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
      PUT: withAuth(async ({ request, params }) => {
        try {
          const { categoryId } = params;
          const data = await request.json();

          const updated = await updateCategory(categoryId, data);

          if (!updated) {
            return json({ error: "Category not found" }, { status: 404 });
          }

          return json(updated);
        } catch (error) {
          console.error("Error in PUT /api/category/$categoryId:", error);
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
          const { categoryId } = params;

          const deleted = await deleteCategory(categoryId);

          if (!deleted) {
            return json({ error: "Category not found" }, { status: 404 });
          }

          return json({ success: true });
        } catch (error) {
          console.error("Error in DELETE /api/category/$categoryId:", error);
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
