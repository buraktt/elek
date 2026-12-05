import test, { afterEach } from "node:test";
import assert from "node:assert/strict";
import type { Env } from "../src/env.ts";
import { removeQuestionVector, questionEmbeddingInput, syncQuestionVector } from "../src/vectorize.ts";

const original = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = original;
});

interface Binding {
  upserts: Array<Array<{ id: string; values: number[] }>>;
  deletes: string[][];
}

function fakeEnv(apiKey: string | undefined): { env: Env; binding: Binding } {
  const binding: Binding = { upserts: [], deletes: [] };
  const env = {
    OPENROUTER_API_KEY: apiKey,
    VECTORIZE_QUESTIONS: {
      upsert: async (vectors: Binding["upserts"][number]) => void binding.upserts.push(vectors),
      deleteByIds: async (ids: string[]) => void binding.deletes.push(ids),
    },
  } as unknown as Env;
  return { env, binding };
}

function stubOpenRouter(answer: Response): Array<{ url: string; auth: string | null; body: Record<string, unknown> }> {
  const calls: Array<{ url: string; auth: string | null; body: Record<string, unknown> }> = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({
      url: String(input),
      auth: new Headers(init?.headers).get("authorization"),
      body: JSON.parse(String(init?.body)) as Record<string, unknown>,
    });
    return answer;
  }) as typeof fetch;
  return calls;
}

const vector = Array.from({ length: 1024 }, (_, i) => i / 1024);

test("embeds text then choices and upserts the vector under the question id", async () => {
  const calls = stubOpenRouter(Response.json({ data: [{ embedding: vector }] }));
  const { env, binding } = fakeEnv("key");

  await syncQuestionVector(env, "q1", " Best pet? ", ["Cat", " Dog ", ""]);

  assert.equal(calls[0]?.url, "https://openrouter.ai/api/v1/embeddings");
  assert.equal(calls[0]?.auth, "Bearer key");
  assert.equal(calls[0]?.body.model, "baai/bge-m3");
  assert.equal(calls[0]?.body.input, "Best pet?\nCat, Dog");
  assert.deepEqual(binding.upserts, [[{ id: "q1", values: vector }]]);
});

test("a question with nothing to embed loses its vector instead", async () => {
  const calls = stubOpenRouter(Response.json({}));
  const { env, binding } = fakeEnv("key");

  await syncQuestionVector(env, "q1", "  ", [" "]);

  assert.equal(calls.length, 0);
  assert.deepEqual(binding.upserts, []);
  assert.deepEqual(binding.deletes, [["q1"]]);
});

test("writes nothing when OpenRouter fails, a vector has the wrong size, or the key is unset", async () => {
  const { env, binding } = fakeEnv("key");

  stubOpenRouter(Response.json({ error: { message: "no credits" } }, { status: 402 }));
  await assert.rejects(syncQuestionVector(env, "q1", "Text", []), /status 402: no credits/);

  stubOpenRouter(Response.json({ data: [{ embedding: [1, 2, 3] }] }));
  await assert.rejects(syncQuestionVector(env, "q1", "Text", []), /expected 1024 numbers/);

  await assert.rejects(syncQuestionVector(fakeEnv(undefined).env, "q1", "Text", []), /OPENROUTER_API_KEY is not configured/);

  assert.deepEqual(binding.upserts, []);
});

test("removes the vector of a deleted question", async () => {
  const { env, binding } = fakeEnv("key");
  await removeQuestionVector(env, "q1");
  assert.deepEqual(binding.deletes, [["q1"]]);
});

test("the embedded input is the text alone when there are no choices", () => {
  assert.equal(questionEmbeddingInput("Text", []), "Text");
});
