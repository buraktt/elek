/**
 * Cloudflare Vectorize v2 REST client for the question index.
 *
 * The admin used to keep question vectors in Qdrant (`questions_bgem3`). They
 * now live in `elek-<env>-questions` (1024 dimensions, cosine). The index and
 * its default namespace are shared: questions are compared across users, so a
 * per-tenant namespace would make similarity blind.
 */
import type { Env } from "./env.ts";
import { DEFAULT_VECTORIZE_QUESTIONS_INDEX } from "./env.ts";

export interface VectorizeMatch {
  id: string;
  score: number;
  metadata: Record<string, unknown>;
}

interface VectorizeQueryResponse {
  success?: boolean;
  errors?: Array<{ message?: string }>;
  result?: {
    matches?: Array<{ id?: unknown; score?: unknown; metadata?: unknown }>;
  };
}

export function vectorizeQueryUrl(accountId: string, index: string): string {
  return `https://api.cloudflare.com/client/v4/accounts/${accountId}/vectorize/v2/indexes/${index}/query`;
}

export function questionIndexName(env: Env): string {
  return env.VECTORIZE_QUESTIONS_INDEX ?? DEFAULT_VECTORIZE_QUESTIONS_INDEX;
}

export async function queryQuestionVectors(env: Env, vector: number[], topK: number): Promise<VectorizeMatch[]> {
  const index = questionIndexName(env);
  const response = await fetch(vectorizeQueryUrl(env.CLOUDFLARE_ACCOUNT_ID, index), {
    method: "POST",
    headers: {
      authorization: `Bearer ${env.CLOUDFLARE_D1_API_TOKEN}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      vector,
      topK,
      returnValues: false,
      returnMetadata: "all",
    }),
  });

  if (!response.ok) {
    throw new Error(`vectorize query failed with status ${response.status}`);
  }

  const body = (await response.json()) as VectorizeQueryResponse;
  if (body.success === false) {
    const message = body.errors?.find((error) => error.message)?.message ?? "unknown error";
    throw new Error(`vectorize query failed: ${message}`);
  }

  const matches = body.result?.matches ?? [];
  return matches
    .filter((match) => typeof match.id === "string" && typeof match.score === "number")
    .map((match) => ({
      id: String(match.id),
      score: Number(match.score),
      metadata:
        match.metadata !== null && typeof match.metadata === "object"
          ? (match.metadata as Record<string, unknown>)
          : {},
    }));
}
