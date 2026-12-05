import test, { afterEach } from "node:test";
import assert from "node:assert/strict";
import type { Env } from "../src/env.ts";
import { similarQuestionMatches } from "../src/qdrant.ts";

const env = { QDRANT_HOSTNAME: "qdrant.test", QDRANT_TLS_ENABLED: "true", QDRANT_API_KEY: "key" } as Env;
const original = globalThis.fetch;

interface Call {
  url: string;
  apiKey: string | null;
  body: Record<string, unknown>;
}

function stubQdrant(answers: unknown[]): Call[] {
  const calls: Call[] = [];
  globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      apiKey: headers.get("api-key"),
      body: JSON.parse(String(init?.body)) as Record<string, unknown>,
    });
    return Promise.resolve(Response.json({ result: answers.shift() }));
  }) as typeof fetch;
  return calls;
}

afterEach(() => {
  globalThis.fetch = original;
});

test("searches by the stored vector and leaves the question itself out", async () => {
  const calls = stubQdrant([
    { points: [{ id: "p1", vector: [0.1, 0.2] }] },
    [
      { id: "p2", score: 0.91, payload: { questionId: "q2" } },
      { id: 7, score: 0.8, payload: { questionId: "q3" } },
      { id: "p4", score: 0.75, payload: {} },
    ],
  ]);

  const matches = await similarQuestionMatches(env, "q1", 20, 0.7);

  assert.deepEqual(matches, [
    { id: "p2", score: 0.91, questionId: "q2" },
    { id: "7", score: 0.8, questionId: "q3" },
  ]);
  assert.equal(calls[0]?.url, "https://qdrant.test:6333/collections/questions_bgem3/points/scroll");
  assert.equal(calls[0]?.apiKey, "key");
  assert.equal(calls[1]?.url, "https://qdrant.test:6333/collections/questions_bgem3/points/search");
  assert.deepEqual(calls[1]?.body, {
    vector: [0.1, 0.2],
    limit: 20,
    with_payload: ["questionId"],
    score_threshold: 0.7,
    filter: { must_not: [{ key: "questionId", match: { value: "q1" } }] },
  });
});

test("answers no matches for a question without a point", async () => {
  const calls = stubQdrant([{ points: [] }]);
  assert.deepEqual(await similarQuestionMatches(env, "q1", 20, 0.7), []);
  assert.equal(calls.length, 1);
});
