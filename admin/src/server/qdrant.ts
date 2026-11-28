import { QdrantClient } from "@qdrant/js-client-rest";

let qdrantClient: QdrantClient | null = null;

const COLLECTION = "questions_bgem3";

function getQdrantClient(): QdrantClient {
  if (!qdrantClient) {
    const qdrantHostname = process.env.QDRANT_HOSTNAME;
    const qdrantApiKey = process.env.QDRANT_API_KEY;
    const qdrantTlsEnabled = process.env.QDRANT_TLS_ENABLED;

    if (!qdrantHostname || !qdrantApiKey || qdrantTlsEnabled === undefined) {
      throw new Error("Qdrant configuration missing");
    }

    const qdrantUrl =
      qdrantTlsEnabled === "true"
        ? `https://${qdrantHostname}:6333`
        : `http://${qdrantHostname}:6333`;
    qdrantClient = new QdrantClient({
      url: qdrantUrl,
      apiKey: qdrantApiKey,
    });
  }

  return qdrantClient;
}

export interface SimilarQuestionResult {
  id: string;
  score: number;
  payload: {
    questionId: string;
    text: string;
    choices: string;
    category: string;
  };
}

export async function findSimilarQuestions(questionId: string): Promise<SimilarQuestionResult[]> {
  const qdrantClient = getQdrantClient();

  // Find the vector for this question in Qdrant
  const searchResult = await qdrantClient.scroll(COLLECTION, {
    filter: {
      must: [
        {
          key: "questionId",
          match: {
            value: questionId,
          },
        },
      ],
    },
    limit: 1,
    with_payload: true,
    with_vector: true,
  });

  if (searchResult.points.length === 0) {
    return [];
  }

  const questionPoint = searchResult.points[0];
  const questionVector = questionPoint.vector as number[];

  // Search for similar questions using the vector
  const similarResult = await qdrantClient.search(COLLECTION, {
    vector: questionVector,
    limit: 20, // +1 to account for the original question
    with_payload: true,
    score_threshold: 0.7, // Only return reasonably similar questions
  });

  // Filter out the original question
  const similarQuestions = similarResult
    .filter((result) => result.payload?.questionId !== questionId)
    .map((result) => ({
      id: result.id.toString(),
      score: result.score,
      payload: result.payload as {
        questionId: string;
        text: string;
        choices: string;
        category: string;
      },
    }));

  return similarQuestions;
}
