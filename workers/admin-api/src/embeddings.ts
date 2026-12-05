/**
 * Question embeddings from OpenRouter (`baai/bge-m3`, 1024 dimensions), the same
 * model and size as the vectors in the Vectorize index `elek-<env>-questions`.
 */
import type { Env } from "./env.ts";

const OPENROUTER_EMBEDDINGS_URL = "https://openrouter.ai/api/v1/embeddings";
export const EMBEDDING_MODEL = "baai/bge-m3";
export const EMBEDDING_DIMENSIONS = 1024;

interface EmbeddingsResponse {
  data?: Array<{ embedding?: unknown }>;
  error?: { message?: unknown };
}

export async function embedText(env: Env, input: string): Promise<number[]> {
  const apiKey = env.OPENROUTER_API_KEY;
  if (apiKey === undefined || apiKey.length === 0) {
    throw new Error("OPENROUTER_API_KEY is not configured");
  }
  const response = await fetch(OPENROUTER_EMBEDDINGS_URL, {
    method: "POST",
    headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
    body: JSON.stringify({ model: EMBEDDING_MODEL, input, encoding_format: "float" }),
  });
  const body = (await response.json().catch(() => ({}))) as EmbeddingsResponse;
  if (!response.ok) {
    const detail = typeof body.error?.message === "string" ? `: ${body.error.message}` : "";
    throw new Error(`OpenRouter embeddings failed with status ${response.status}${detail}`);
  }
  const embedding = body.data?.[0]?.embedding;
  if (
    !Array.isArray(embedding) ||
    embedding.length !== EMBEDDING_DIMENSIONS ||
    embedding.some((value) => typeof value !== "number")
  ) {
    throw new Error(`OpenRouter embeddings: expected ${EMBEDDING_DIMENSIONS} numbers`);
  }
  return embedding as number[];
}
