/**
 * Question similarity over the Vectorize index `elek-<env>-questions`.
 *
 * One vector per question, 1024 dimensions (bge-m3), cosine metric, vector id =
 * the question id in D1. A similarity search reads the stored vector of the
 * question and queries the index with it. Writes keep the index in step with D1:
 * `syncQuestionVector` embeds the question (embeddings.ts) and upserts it,
 * `removeQuestionVector` deletes it.
 */
import { embedText } from "./embeddings.ts";
import type { Env } from "./env.ts";

/** What is embedded for a question: its text, then its choices in order. */
export function questionEmbeddingInput(text: string, choices: readonly string[]): string {
  const joined = choices.map((choice) => choice.trim()).filter((choice) => choice.length > 0).join(", ");
  return joined.length === 0 ? text.trim() : `${text.trim()}\n${joined}`;
}

/**
 * Embed the question and write its vector. A question with no text and no
 * choices has nothing to embed, so its vector is removed instead.
 */
export async function syncQuestionVector(
  env: Env,
  questionId: string,
  text: string,
  choices: readonly string[],
): Promise<void> {
  const input = questionEmbeddingInput(text, choices);
  if (input.length === 0) {
    await removeQuestionVector(env, questionId);
    return;
  }
  const values = await embedText(env, input);
  await env.VECTORIZE_QUESTIONS.upsert([{ id: questionId, values }]);
}

export async function removeQuestionVector(env: Env, questionId: string): Promise<void> {
  await env.VECTORIZE_QUESTIONS.deleteByIds([questionId]);
}

export interface QuestionMatch {
  /** The id of the row in D1 (the Vectorize vector id). */
  questionId: string;
  score: number;
}

/**
 * Questions closest to `questionId`, best first, without the question itself.
 * An empty list when the question has no vector or nothing reaches `minScore`.
 * Vectorize has no score threshold, so the floor is applied to the matches.
 */
export async function similarQuestionMatches(
  env: Env,
  questionId: string,
  limit: number,
  minScore: number,
): Promise<QuestionMatch[]> {
  const [stored] = await env.VECTORIZE_QUESTIONS.getByIds([questionId]);
  if (stored === undefined) {
    return [];
  }

  // One extra match: the question itself is the closest vector.
  const { matches } = await env.VECTORIZE_QUESTIONS.query(Array.from(stored.values), {
    topK: limit + 1,
    returnValues: false,
    returnMetadata: "none",
  });

  return matches
    .filter((match) => match.id !== questionId && match.score >= minScore)
    .slice(0, limit)
    .map((match) => ({ questionId: match.id, score: match.score }));
}
