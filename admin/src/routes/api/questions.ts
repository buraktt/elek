import { getQuestionsList, QuestionListFilters } from "@/server/questions";
import { requireAuth } from "@/server/requireAuth";
import { createFileRoute } from "@tanstack/react-router";
import { json } from "@tanstack/react-start";

export const Route = createFileRoute("/api/questions")({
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

          const result = await getQuestionsList(
            page,
            pageSize,
            filters as QuestionListFilters
          );

          return json(result);
        } catch (error) {
          console.error("Error in /api/questions:", error);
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
