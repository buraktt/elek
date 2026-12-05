/**
 * Question embeddings.
 *
 * The admin embeds a question with the same prompt and model the question
 * generator used (Ollama `/api/embeddings`, `bge-m3:latest`), so the vector is
 * comparable with the vectors already in the Vectorize index:
 *
 *   Question: <text>\nChoices: <choice text, comma separated>\nCategory: <id>
 *
 * EMBEDDINGS_URL points at the Ollama base URL (for example
 * `http://localhost:11434`); `/api/embeddings` is appended.
 */
import type { Env } from "./env.ts";
import { DEFAULT_EMBEDDINGS_MODEL, QUESTION_VECTOR_DIMENSIONS } from "./env.ts";

export interface QuestionEmbeddingInput {
  text: string;
  choices: string[];
  category: string;
}

interface EmbeddingsResponse {
  embedding?: unknown;
}

export function questionEmbeddingPrompt(input: QuestionEmbeddingInput): string {
  return `Question: ${input.text}\nChoices: ${input.choices.join(", ")}\nCategory: ${input.category}`;
}

function embeddingsEndpoint(baseUrl: string): string {
  return `${baseUrl.replace(/\/+$/, "")}/api/embeddings`;
}

export async function embedText(env: Env, prompt: string): Promise<number[]> {
  if (env.EMBEDDINGS_URL === undefined || env.EMBEDDINGS_URL.length === 0) {
    throw new Error("EMBEDDINGS_URL is not configured");
  }

  const response = await fetch(embeddingsEndpoint(env.EMBEDDINGS_URL), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ model: env.EMBEDDINGS_MODEL ?? DEFAULT_EMBEDDINGS_MODEL, prompt }),
  });

  if (!response.ok) {
    throw new Error(`embeddings request failed with status ${response.status}`);
  }

  const body = (await response.json()) as EmbeddingsResponse;
  const embedding = body.embedding;
  if (!Array.isArray(embedding) || embedding.some((value) => typeof value !== "number")) {
    throw new Error("embeddings response has no numeric embedding");
  }
  if (embedding.length !== QUESTION_VECTOR_DIMENSIONS) {
    throw new Error(
      `embeddings response has ${embedding.length} dimensions, the question index expects ${QUESTION_VECTOR_DIMENSIONS}`,
    );
  }
  return embedding as number[];
}

export async function embedQuestion(env: Env, input: QuestionEmbeddingInput): Promise<number[]> {
  return embedText(env, questionEmbeddingPrompt(input));
}
