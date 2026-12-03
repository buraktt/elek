/**
 * The vote vectors of src/data/user-vectors.ts: the hash folding of
 * pkg/service/vector.go and the Vectorize round trip.
 *
 * The expected hash values were produced by the Go implementation itself
 * (`hash/fnv` New64a / New32a on the same inputs), so a change of the folding
 * breaks these assertions rather than silently making old and new vectors
 * incomparable.
 *
 * Run with `node --test test/user-vectors.test.ts`.
 */
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import type { Env } from "../src/core.ts";
import {
  VECTOR_SIZE,
  answerValue,
  buildVector,
  emptyVector,
  fnv1a32,
  fnv1a64,
  foldAnswer,
  readUserVector,
  updateUserVector,
  updateUserVectorQuietly,
  vectorSlot,
} from "../src/data/user-vectors.ts";
import { installFetch, World } from "./fake-d1.ts";

const world = new World();
const env: Env = world.env();
const restore = installFetch(world);
after(() => restore());

describe("hash folding (parity with pkg/service/vector.go)", () => {
  it("hashes ids with FNV-1a 64 bit like the Go code", () => {
    // go: fnv.New64a().Write([]byte("question-1")).Sum64()
    assert.equal(fnv1a64("question-1"), 17393669869987692363n);
    assert.equal(fnv1a64("2zuYJqBcC9welNTfYglbUgSxZ0P"), 313800216377641126n);
    assert.equal(fnv1a64(""), 14695981039346656037n);
  });

  it("hashes choices with FNV-1a 32 bit like the Go code", () => {
    // go: fnv.New32a().Write([]byte("question-1")).Sum32()
    assert.equal(fnv1a32("question-1"), 833837227);
    assert.equal(fnv1a32("a"), 3826002220);
    assert.equal(fnv1a32(""), 2166136261);
  });

  it("folds a question id into one of 1536 slots", () => {
    assert.equal(vectorSlot("question-1"), 843);
    assert.equal(vectorSlot("2zuYJqBcC9welNTfYglbUgSxZ0P"), 166);
    assert.equal(vectorSlot(""), 293);
    assert.equal(VECTOR_SIZE, 1536);
  });

  it("maps a choice id to a value between -1 and 1 in float32", () => {
    // go: float32(sum32 % 20001) / 10000.0 - 1.0
    assert.equal(answerValue("question-1"), Math.fround(0.5538));
    assert.equal(answerValue("a"), Math.fround(0.093000054));
    assert.equal(answerValue(""), Math.fround(-0.204));
    for (const value of [answerValue("x"), answerValue("y")]) {
      assert.ok(value >= -1 && value <= 1);
    }
  });
});

describe("vector folding", () => {
  it("writes the answer value into the slot of the question", () => {
    const values = foldAnswer(emptyVector(), "question-1", "choice-2");
    assert.equal(values.length, VECTOR_SIZE);
    assert.equal(values[vectorSlot("question-1")], answerValue("choice-2"));
    assert.equal(values.filter((value) => value !== 0).length, 1);
  });

  it("pads a stored vector that came back short", () => {
    const values = foldAnswer([0.5], "question-1", "choice-2");
    assert.equal(values.length, VECTOR_SIZE);
    assert.equal(values[0], 0.5);
  });

  it("ignores a skip, so an unanswered question keeps its slot", () => {
    const values = foldAnswer(emptyVector(), "question-1", "");
    assert.deepEqual(values, emptyVector());
  });

  it("builds a whole vector from the votes, later answers winning a slot", () => {
    const values = buildVector([
      { question: "question-1", choice: "choice-2" },
      { question: "2zuYJqBcC9welNTfYglbUgSxZ0P", choice: "choice-9" },
      { question: "skipped", choice: "" },
    ]);
    assert.equal(values.length, VECTOR_SIZE);
    assert.equal(values[vectorSlot("question-1")], answerValue("choice-2"));
    assert.equal(values[vectorSlot("2zuYJqBcC9welNTfYglbUgSxZ0P")], answerValue("choice-9"));
    assert.equal(values.filter((value) => value !== 0).length, 2);
    // The Go rebuild skipped votes without a choice; so does this one.
    assert.equal(values[vectorSlot("skipped")], 0);
  });
});

describe("Vectorize round trip", () => {
  /**
   * The fake Vectorize answers `upsert` with a count and keeps nothing, so the
   * written vector is read back from the recorded request (the NDJSON body of a
   * one-vector upsert parses as JSON).
   */
  function lastUpsert(): { id: string; values: number[] } {
    for (let index = world.requests.length - 1; index >= 0; index -= 1) {
      const request = world.requests[index];
      if (request !== undefined && request.url.endsWith("/upsert")) {
        // `upsertVectors` builds an NDJSON line and the Vectorize client
        // JSON-stringifies its argument, so the fake records a JSON string for a
        // one-vector upsert. Accept both shapes: the object is what the endpoint
        // has to receive.
        const body =
          typeof request.body === "string"
            ? (JSON.parse(request.body) as { id: string; values: number[] })
            : (request.body as { id: string; values: number[] });
        return body;
      }
    }
    throw new Error("no vector upsert was recorded");
  }

  it("starts from zeros for a user without a vector and keeps 1536 dimensions", async () => {
    await updateUserVector(env, "user-a", "question-1", "choice-2");
    const written = lastUpsert();
    assert.equal(written.id, "user-a");
    assert.equal(written.values.length, VECTOR_SIZE);
    assert.equal(written.values[vectorSlot("question-1")], answerValue("choice-2"));
    assert.equal(written.values.filter((value) => value !== 0).length, 1);
  });

  it("keeps the earlier answers when a second vote is folded in", async () => {
    // A stored vector is what Vectorize returns from get_by_ids.
    const stored = emptyVector();
    stored[vectorSlot("question-1")] = answerValue("choice-2");
    world.vectors.set("user-b", stored);
    assert.deepEqual(await readUserVector(env, "user-b"), stored);

    await updateUserVector(env, "user-b", "2zuYJqBcC9welNTfYglbUgSxZ0P", "choice-9");
    const written = lastUpsert();
    assert.equal(written.values[vectorSlot("question-1")], answerValue("choice-2"));
    assert.equal(written.values[vectorSlot("2zuYJqBcC9welNTfYglbUgSxZ0P")], answerValue("choice-9"));
  });

  it("answers null for a user without a vector", async () => {
    assert.equal(await readUserVector(env, "user-unknown"), null);
  });

  it("logs a Vectorize failure instead of failing the vote", async () => {
    const original = globalThis.fetch;
    const before = world.requests.length;
    globalThis.fetch = (() => Promise.reject(new Error("vectorize is down"))) as typeof fetch;
    try {
      await updateUserVectorQuietly(env, "user-c", "question-1", "choice-2");
    } finally {
      globalThis.fetch = original;
    }
    assert.equal(world.requests.length, before);
  });

  it("does not touch the index for a skip", async () => {
    const before = world.requests.length;
    await updateUserVectorQuietly(env, "user-d", "question-1", "");
    assert.equal(world.requests.length, before);
  });
});
