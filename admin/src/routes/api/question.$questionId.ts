import {
  deleteQuestion,
  getQuestion,
  updateQuestion,
} from "@/server/questions";
import { withAuth } from "@/server/requireAuthMiddleware";
import { createFileRoute } from "@tanstack/react-router";
import { json } from "@tanstack/react-start";

export const Route = createFileRoute("/api/question/$questionId")({
  server: {
    handlers: {
      GET: withAuth(async ({ params }) => {
        try {
          const { questionId } = params;
          const question = await getQuestion(questionId);

          if (!question) {
            return json({ error: "Question not found" }, { status: 404 });
          }

          return json(question);
        } catch (error) {
          console.error("Error in GET /api/question/$questionId:", error);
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
          const { questionId } = params;
          const data = await request.json();

          const updated = await updateQuestion(questionId, data);

          if (!updated) {
            return json({ error: "Question not found" }, { status: 404 });
          }

          return json(updated);
        } catch (error) {
          console.error("Error in PUT /api/question/$questionId:", error);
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
          const { questionId } = params;
          const deleted = await deleteQuestion(questionId);

          if (!deleted) {
            return json({ error: "Question not found" }, { status: 404 });
          }

          return json({ success: true });
        } catch (error) {
          console.error("Error in DELETE /api/question/$questionId:", error);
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
