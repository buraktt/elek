import { db } from "@/server/db";
import { withAuth } from "@/server/requireAuthMiddleware";
import { QdrantClient } from '@qdrant/js-client-rest';
import { createFileRoute } from "@tanstack/react-router";
import { json } from "@tanstack/react-start";

export const Route = createFileRoute("/api/questions/similar/$questionId")({
  server: {
    handlers: {
      GET: withAuth(async ({ params }) => {
        try {
          const { questionId } = params;

          // Get the question from MongoDB to get its embedding
          const question = await db.collection('questions').findOne({ _id: questionId }) as any;
          if (!question) {
            return json({ error: "Question not found" }, { status: 404 });
          }

          // Get environment variables
          const qdrantHostname = process.env.QDRANT_HOSTNAME;
          const qdrantApiKey = process.env.QDRANT_API_KEY;
          const qdrantTlsEnabled = process.env.QDRANT_TLS_ENABLED;

          if (!qdrantHostname || !qdrantApiKey || qdrantTlsEnabled === undefined) {
            return json({ error: "Qdrant configuration missing" }, { status: 500 });
          }

          // Initialize Qdrant client
          const qdrantUrl = qdrantTlsEnabled === 'true' ? `https://${qdrantHostname}:6333` : `http://${qdrantHostname}:6333`;
          const qdrantClient = new QdrantClient({
            url: qdrantUrl,
            apiKey: qdrantApiKey,
          });

          // Find the vector for this question in Qdrant
          const searchResult = await qdrantClient.scroll('questions', {
            filter: {
              must: [
                {
                  key: "questionId",
                  match: {
                    value: questionId
                  }
                }
              ]
            },
            limit: 1,
            with_payload: true,
            with_vector: true
          });

          if (searchResult.points.length === 0) {
            return json([]);
          }

          const questionPoint = searchResult.points[0];
          const questionVector = questionPoint.vector as number[];

          // Search for similar questions using the vector
          const similarResult = await qdrantClient.search('questions', {
            vector: questionVector,
            limit: 11, // +1 to account for the original question
            with_payload: true,
            score_threshold: 0.7, // Only return reasonably similar questions
          });

          // Filter out the original question
          const similarQuestions = similarResult.filter(result => result.payload?.questionId !== questionId);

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