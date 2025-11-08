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

          // Collect all question IDs to fetch moderation labels in a single query
          const questionIds = similarQuestions.map(similar => similar.payload.questionId);

          // Fetch moderation labels for all similar questions in one query
          const moderationLabelsMap = new Map<string, string[]>();
          if (questionIds.length > 0) {
            const questionsData = await db.collection('questions').find(
              { _id: { $in: questionIds } } as any,
              { projection: { _id: 1, moderationLabels: 1 } }
            ).toArray();

            questionsData.forEach((question: any) => {
              moderationLabelsMap.set(question._id, question.moderationLabels || []);
            });
          }

          // Enrich similar questions with moderation labels
          const enrichedSimilarQuestions = similarQuestions.map(similar => ({
            ...similar,
            payload: {
              ...similar.payload,
              moderationLabels: moderationLabelsMap.get(similar.payload.questionId) || []
            }
          }));

          return json(enrichedSimilarQuestions);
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