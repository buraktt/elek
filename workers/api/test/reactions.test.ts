/**
 * The reaction routes of src/routes/reactions.ts, ported from
 * cmd/api/handler/reaction/*.go and pkg/service/reaction.go.
 *
 * A reaction row lives in the shared data database, keyed by its reactor
 * (`user_id`). The likes/dislikes it moves are counters on the parent, which can
 * be a question or a comment or a user. These tests check both sides of every
 * branch of the Go service: first reaction, same reaction, changed reaction,
 * removal.
 *
 * Run with `node --test test/reactions.test.ts`.
 */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import type { Env } from "../src/core.ts";
import { insertQuestion, insertUser, registerAll } from "./vote-fixtures.ts";
import { installFetch, World } from "./fake-d1.ts";
import { errorCodeOf, TestRouter } from "./harness.ts";

const world = new World();
const env: Env = world.env();
const app = new TestRouter(env);
registerAll(app.router);
const restore = installFetch(world);
after(() => restore());

const ANNA = "anna";
const BRUNO = "bruno";

before(() => {
  insertUser(world, { id: ANNA, name: "Anna" });
  insertUser(world, { id: BRUNO, name: "Bruno" });
  insertQuestion(world, {
    id: "reaction-question",
    createdBy: BRUNO,
    text: "React to me",
    choices: [{ id: "reaction-choice", text: "yes" }],
  });
  world.insert("comments", {
    id: "reaction-comment",
    type: "question",
    parent_id: "reaction-question",
    text: "a comment",
    choice_id: null,
    created_by: ANNA,
    name: "Anna",
    profile_image: null,
    likes: 0,
    dislikes: 0,
    comments: 0,
    created_at: Date.now(),
  });
});

describe("POST /reaction/create on a question", () => {
  it("stores the reaction and counts the like on the question", async () => {
    const answer = await app.call("POST", "/reaction/create", {
      userId: ANNA,
      body: { type: "question", parent: "reaction-question", reaction: "like" },
    });
    assert.equal(answer.status, 201);
    assert.deepEqual(answer.body, { parent: "reaction-question", likes: 1, dislikes: 0 });

    const [reaction] = world.rows("reactions").filter((row) => row.user_id === ANNA);
    assert.equal(reaction?.user_id, ANNA);
    assert.equal(reaction?.type, "question");
    assert.equal(reaction?.parent_id, "reaction-question");
    assert.equal(reaction?.reaction, "like");

    const question = world.rows("questions").find((row) => row.id === "reaction-question");
    assert.equal(question?.likes, 1);
    assert.equal(question?.dislikes, 0);
  });

  it("answers 201 null when the same reaction is repeated (the Go service's nil, nil)", async () => {
    const answer = await app.call("POST", "/reaction/create", {
      userId: ANNA,
      body: { type: "question", parent: "reaction-question", reaction: "like" },
    });
    assert.equal(answer.status, 201);
    assert.equal(answer.text, "null");

    const question = world.rows("questions").find((row) => row.id === "reaction-question");
    assert.equal(question?.likes, 1, "a repeated reaction must not count twice");
    const annaQuestionReactions = world
      .rows("reactions")
      .filter((row) => row.user_id === ANNA && row.type === "question" && row.parent_id === "reaction-question");
    assert.equal(annaQuestionReactions.length, 1);
  });

  it("swaps the counters when the reaction changes", async () => {
    const answer = await app.call("POST", "/reaction/create", {
      userId: ANNA,
      body: { type: "question", parent: "reaction-question", reaction: "dislike" },
    });
    assert.equal(answer.status, 201);
    assert.deepEqual(answer.body, { parent: "reaction-question", likes: 0, dislikes: 1 });

    const question = world.rows("questions").find((row) => row.id === "reaction-question");
    assert.equal(question?.likes, 0);
    assert.equal(question?.dislikes, 1);
  });
});

describe("POST /reaction/create on other parents", () => {
  it("counts a like on a user", async () => {
    const answer = await app.call("POST", "/reaction/create", {
      userId: ANNA,
      body: { type: "user", parent: BRUNO, reaction: "like" },
    });
    assert.equal(answer.status, 201);
    assert.deepEqual(answer.body, { parent: BRUNO, likes: 1, dislikes: 0 });
    const user = world.rows("users").find((row) => row.id === BRUNO);
    assert.equal(user?.likes, 1);
  });

  it("counts a dislike on a comment of another user", async () => {
    const answer = await app.call("POST", "/reaction/create", {
      userId: BRUNO,
      body: { type: "comment", parent: "reaction-comment", reaction: "dislike" },
    });
    assert.equal(answer.status, 201);
    assert.deepEqual(answer.body, { parent: "reaction-comment", likes: 0, dislikes: 1 });
    const comment = world.rows("comments").find((row) => row.id === "reaction-comment");
    assert.equal(comment?.dislikes, 1);
  });

  it("stores an unknown parent type without moving any counter", async () => {
    const answer = await app.call("POST", "/reaction/create", {
      userId: ANNA,
      body: { type: "nonsense", parent: "whatever", reaction: "like" },
    });
    assert.equal(answer.status, 201);
    assert.deepEqual(answer.body, { parent: "whatever", likes: 0, dislikes: 0 });
  });

  it("answers 401 without a session", async () => {
    const answer = await app.call("POST", "/reaction/create", {
      body: { type: "question", parent: "reaction-question", reaction: "like" },
    });
    assert.equal(answer.status, 401);
    assert.equal(errorCodeOf(answer), "UNAUTHORIZED");
  });
});

describe("POST /reaction/remove/{reactionId}", () => {
  it("deletes the reaction and takes the counter back", async () => {
    const reaction = world
      .rows("reactions")
      .find((row) => row.user_id === ANNA && row.parent_id === "reaction-question");
    assert.ok(reaction !== undefined);

    const answer = await app.call("POST", `/reaction/remove/${String(reaction.id)}`, { userId: ANNA });
    assert.equal(answer.status, 204);
    assert.equal(answer.text, "");
    assert.equal(
      world.rows("reactions").filter((row) => row.id === reaction.id).length,
      0,
      "the reaction row must be gone",
    );

    const question = world.rows("questions").find((row) => row.id === "reaction-question");
    assert.equal(question?.dislikes, 0);
  });

  it("answers 403 FORBIDDEN for somebody else's reaction", async () => {
    world.insert("reactions", {
      id: "foreign-reaction",
      user_id: BRUNO,
      type: "question",
      parent_id: "reaction-question",
      reaction: "like",
      created_at: Date.now(),
    });

    const answer = await app.call("POST", "/reaction/remove/foreign-reaction", { userId: ANNA });
    assert.equal(answer.status, 403);
    assert.equal(errorCodeOf(answer), "FORBIDDEN");
    assert.equal((answer.body as { message: string }).message, "User is not the owner of the reaction");
  });

  it("answers 500 when the reaction is gone", async () => {
    const answer = await app.call("POST", "/reaction/remove/never-existed", { userId: ANNA });
    assert.equal(answer.status, 500);
    assert.equal(errorCodeOf(answer), "INTERNAL_SERVER_ERROR");
  });
});
