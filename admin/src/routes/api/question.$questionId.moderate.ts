import { updateQuestionModeration } from "@/server/questions";
import { withAuth } from "@/server/requireAuthMiddleware";
import { createFileRoute } from "@tanstack/react-router";
import { json } from "@tanstack/react-start";

export const Route = createFileRoute("/api/question/$questionId/moderate")({
  server: {
    handlers: {
      PUT: withAuth(async ({ request, params }) => {
        try {
          const { questionId } = params;
          const moderationData = await request.json();

          const question = await updateQuestionModeration(questionId, moderationData);

          if (!question) {
            return json(
              { error: "Question not found" },
              { status: 404 }
            );
          }

          return json(question);
        } catch (error) {
          console.error("Error in /api/question/$questionId/moderate:", error);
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