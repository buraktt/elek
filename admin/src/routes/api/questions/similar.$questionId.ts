import { db } from "@/server/db";
import { findSimilarQuestions } from "@/server/qdrant";
import { withAuth } from "@/server/requireAuthMiddleware";
import { createFileRoute } from "@tanstack/react-router";
import { json } from "@tanstack/react-start";

export const Route = createFileRoute("/api/questions/similar/$questionId")({
  server: {
    handlers: {
      GET: withAuth(async ({ params }) => {
        try {
          const { questionId } = params;

          // Get the question from MongoDB to verify it exists
          const question = await db.collection('questions').findOne({ _id: questionId }) as any;
          if (!question) {
            return json({ error: "Question not found" }, { status: 404 });
          }

          // Find similar questions using Qdrant
          const similarQuestions = await findSimilarQuestions(questionId);

          return json(similarQuestions);
        } catch (error) {
          console.error("Error in /api/questions/similar:", error);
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