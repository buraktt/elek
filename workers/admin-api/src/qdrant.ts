/**
 * Qdrant REST client for the question collection.
 *
 * Qdrant holds one point per question (`questions_bgem3`, payload `questionId`).
 * A Worker cannot open Qdrant's gRPC port, so this talks to the REST API on
 * port 6333 with `fetch`. Similarity searches by the vector Qdrant already
 * stores for the question, so nothing is embedded here.
 */
import type { Env } from "./env.ts";
import { QDRANT_QUESTIONS_COLLECTION } from "./env.ts";

export interface QuestionMatch {
  /** Qdrant point id. */
  id: string;
  score: number;
  /** `payload.questionId`, the id of the row in D1. */
  questionId: string;
}

interface QdrantPoint {
  id?: unknown;
  score?: unknown;
  payload?: Record<string, unknown> | null;
  vector?: unknown;
}

interface QdrantResponse<T> {
  result?: T;
}

export function qdrantBaseUrl(env: Env): string {
  const hostname = env.QDRANT_HOSTNAME;
  if (hostname === undefined || hostname.length === 0 || env.QDRANT_API_KEY === undefined || env.QDRANT_API_KEY.length === 0) {
    throw new Error("Qdrant configuration missing: QDRANT_HOSTNAME and QDRANT_API_KEY are required");
  }
  const scheme = env.QDRANT_TLS_ENABLED === "true" ? "https" : "http";
  return `${scheme}://${hostname}:6333`;
}

async function qdrantPost<T>(env: Env, path: string, body: unknown): Promise<T> {
  const response = await fetch(`${qdrantBaseUrl(env)}/collections/${QDRANT_QUESTIONS_COLLECTION}${path}`, {
    method: "POST",
    headers: { "api-key": env.QDRANT_API_KEY ?? "", "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    throw new Error(`qdrant ${path} failed with status ${response.status}`);
  }
  const parsed = (await response.json()) as QdrantResponse<T>;
  if (parsed.result === undefined) {
    throw new Error(`qdrant ${path} returned no result`);
  }
  return parsed.result;
}

/** The stored vector of a question, or null when the collection has no point for it. */
async function questionVector(env: Env, questionId: string): Promise<number[] | null> {
  const { points } = await qdrantPost<{ points: QdrantPoint[] }>(env, "/points/scroll", {
    filter: { must: [{ key: "questionId", match: { value: questionId } }] },
    limit: 1,
    with_payload: false,
    with_vector: true,
  });
  const vector = points[0]?.vector;
  if (points.length === 0) {
    return null;
  }
  if (!Array.isArray(vector) || vector.some((value) => typeof value !== "number")) {
    throw new Error("qdrant point has no unnamed numeric vector");
  }
  return vector as number[];
}

/**
 * Questions closest to `questionId`, best first, without the question itself.
 * An empty list when the question has no vector or nothing reaches `minScore`.
 */
export async function similarQuestionMatches(
  env: Env,
  questionId: string,
  limit: number,
  minScore: number,
): Promise<QuestionMatch[]> {
  const vector = await questionVector(env, questionId);
  if (vector === null) {
    return [];
  }

  const points = await qdrantPost<QdrantPoint[]>(env, "/points/search", {
    vector,
    limit,
    with_payload: ["questionId"],
    score_threshold: minScore,
    filter: { must_not: [{ key: "questionId", match: { value: questionId } }] },
  });

  const matches: QuestionMatch[] = [];
  for (const point of points) {
    const matchedId = point.payload?.questionId;
    if (typeof matchedId !== "string" || typeof point.score !== "number" || point.id === undefined) {
      continue;
    }
    matches.push({ id: String(point.id), score: point.score, questionId: matchedId });
  }
  return matches;
}
