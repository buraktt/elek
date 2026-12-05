import test from "node:test";
import assert from "node:assert/strict";
import type { Env } from "../src/env.ts";
import { similarQuestionMatches } from "../src/vectorize.ts";

interface Fake {
  env: Env;
  queries: Array<{ vector: number[]; options: Record<string, unknown> | undefined }>;
}

function fakeEnv(stored: Record<string, number[]>, matches: Array<{ id: string; score: number }>): Fake {
  const queries: Fake["queries"] = [];
  const binding = {
    getByIds: async (ids: string[]) => ids.flatMap((id) => (stored[id] === undefined ? [] : [{ id, values: stored[id] }])),
    query: async (vector: number[], options?: Record<string, unknown>) => {
      queries.push({ vector, options });
      return { matches: matches.map((match) => ({ ...match, metadata: {} })) };
    },
  };
  return { env: { VECTORIZE_QUESTIONS: binding } as unknown as Env, queries };
}

test("queries by the stored vector, drops the question itself and scores below the floor", async () => {
  const { env, queries } = fakeEnv({ q1: [0.1, 0.2] }, [
    { id: "q1", score: 1 },
    { id: "q2", score: 0.91 },
    { id: "q3", score: 0.7 },
    { id: "q4", score: 0.69 },
  ]);

  const matches = await similarQuestionMatches(env, "q1", 20, 0.7);

  assert.deepEqual(matches, [
    { questionId: "q2", score: 0.91 },
    { questionId: "q3", score: 0.7 },
  ]);
  assert.deepEqual(queries[0]?.vector, [0.1, 0.2]);
  assert.equal(queries[0]?.options?.topK, 21);
});

test("returns at most `limit` matches even when the question itself is not in the answer", async () => {
  const { env } = fakeEnv({ q1: [1] }, [
    { id: "q2", score: 0.9 },
    { id: "q3", score: 0.8 },
    { id: "q4", score: 0.75 },
  ]);
  assert.deepEqual(
    (await similarQuestionMatches(env, "q1", 2, 0.7)).map((match) => match.questionId),
    ["q2", "q3"],
  );
});

test("answers no matches for a question without a vector, without querying", async () => {
  const { env, queries } = fakeEnv({}, [{ id: "q2", score: 0.9 }]);
  assert.deepEqual(await similarQuestionMatches(env, "q1", 20, 0.7), []);
  assert.equal(queries.length, 0);
});
