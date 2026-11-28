import { getQuestionsList, QuestionListFilters } from "@/server/questions";
import { withAuth } from "@/server/requireAuthMiddleware";
import { createFileRoute } from "@tanstack/react-router";
import { json } from "@tanstack/react-start";

export const Route = createFileRoute("/api/questions")({
  server: {
    handlers: {
      POST: withAuth(async ({ request }) => {
        try {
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
      }),
    },
  },
});
