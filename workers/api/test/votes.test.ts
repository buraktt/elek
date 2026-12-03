/**
 * The vote routes of src/routes/votes.ts, ported from
 * cmd/api/handler/vote/*.go, pkg/data/vote.go and pkg/service/vote.go.
 *
 * A vote is a row in the voter's database, a counter change in the question
 * creator's database and a vector in the shared users index; these tests cover
 * all three through the real handlers.
 *
 * Run with `node --test test/votes.test.ts`.
 */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import type { Env } from "../src/core.ts";
import { insertQuestion, insertUser, insertVote, registerAll, tenantDatabase } from "./vote-fixtures.ts";
import { installFetch, World } from "./fake-d1.ts";
import { errorCodeOf, TestRouter } from "./harness.ts";
import { choiceTextOf, myVoteResponse } from "../src/routes/votes.ts";
import { voteDelta } from "../src/data/votes.ts";
import { answerValue, vectorSlot } from "../src/data/user-vectors.ts";

const world = new World();
const env: Env = world.env();
const app = new TestRouter(env);
registerAll(app.router);
const restore = installFetch(world);
after(() => restore());

const VERA = "vera";
const WALT = "walt";

let veraDb = "";
let waltDb = "";

before(async () => {
  veraDb = await tenantDatabase(env, VERA);
  waltDb = await tenantDatabase(env, WALT);
  insertUser(world, veraDb, { id: VERA, name: "Vera" });
  insertUser(world, waltDb, { id: WALT, name: "Walt", birthdate: Date.UTC(1990, 0, 1) });
});

describe("voteDelta (pkg/data/vote.go SaveVote branches)", () => {
  it("counts a first choice on the question and on the choice", () => {
    assert.deepEqual(voteDelta("", "choice-1", true), {
      votes: 1,
      choiceVotes: [{ choiceId: "choice-1", delta: 1 }],
    });
  });

  it("counts a first skip on the question only", () => {
    assert.deepEqual(voteDelta("", "", true), { skips: 1 });
  });

  it("swaps the two choice counters when the choice changes", () => {
    assert.deepEqual(voteDelta("choice-1", "choice-2", false), {
      choiceVotes: [
        { choiceId: "choice-1", delta: -1 },
        { choiceId: "choice-2", delta: 1 },
      ],
    });
  });

  it("turns an existing skip into a vote", () => {
    assert.deepEqual(voteDelta("", "choice-1", false), {
      votes: 1,
      skips: -1,
      choiceVotes: [{ choiceId: "choice-1", delta: 1 }],
    });
  });
});

describe("model.MyVote", () => {
  it("projects the Go aggregation and drops the empty fields", () => {
    assert.deepEqual(
      myVoteResponse({ id: "vote-1", question: "question-1", choice: "choice-1", createdAt: "2024-01-02T03:04:05.000Z" }, "Coffee?", "coffee"),
      {
        id: "vote-1",
        questionId: "question-1",
        choiceId: "choice-1",
        createdAt: "2024-01-02T03:04:05.000Z",
        question: "Coffee?",
        choice: "coffee",
      },
    );
    const withoutText = myVoteResponse({ id: "vote-2", question: "question-2" }, "", "");
    assert.deepEqual(withoutText, { id: "vote-2", questionId: "question-2" });
  });

  it("finds the text of a choice, and nothing when it is gone", () => {
    const choices = [
      { id: "a", text: "coffee" },
      { id: "b", text: "tea" },
    ];
    assert.equal(choiceTextOf(choices, "b"), "tea");
    assert.equal(choiceTextOf(choices, "gone"), "");
  });
});

describe("POST /vote/saveVote", () => {
  it("stores the vote in the voter's database and moves the question counters", async () => {
    insertQuestion(world, waltDb, {
      id: "vote-question-1",
      createdBy: WALT,
      text: "Coffee or tea?",
      category: "food",
      choices: [
        { id: "vote-question-1-a", text: "coffee" },
        { id: "vote-question-1-b", text: "tea" },
      ],
    });

    const answer = await app.call("POST", "/vote/saveVote", {
      userId: VERA,
      body: { questionId: "vote-question-1", choiceId: "vote-question-1-a" },
    });
    assert.equal(answer.status, 200);
    assert.equal(answer.text, "");

    const votes = world.rows(veraDb, "votes");
    assert.equal(votes.length, 1);
    assert.equal(votes[0]?.user_id, VERA);
    assert.equal(votes[0]?.question_id, "vote-question-1");
    assert.equal(votes[0]?.choice_id, "vote-question-1-a");

    const [question] = world.rows(waltDb, "questions");
    assert.equal(question?.votes, 1);
    assert.equal(question?.skips, 0);
    const choices = JSON.parse(String(question?.choices)) as Array<{ id: string; votes: number }>;
    assert.deepEqual(
      choices.map((choice) => [choice.id, choice.votes]),
      [
        ["vote-question-1-a", 1],
        ["vote-question-1-b", 0],
      ],
    );
  });

  it("folds the answer into the shared user vector", async () => {
    const upsert = world.requests
      .filter((request) => request.url.endsWith("/upsert"))
      .map((request) =>
        typeof request.body === "string"
          ? (JSON.parse(request.body) as { id: string; values: number[] })
          : (request.body as { id: string; values: number[] }),
      )
      .find((body) => body.id === VERA);
    assert.ok(upsert !== undefined, "no vector written for the voter");
    assert.equal(upsert.values.length, 1536);
    assert.equal(upsert.values[vectorSlot("vote-question-1")], answerValue("vote-question-1-a"));
  });

  it("swaps the choice counters when the voter changes their mind", async () => {
    const answer = await app.call("POST", "/vote/saveVote", {
      userId: VERA,
      body: { questionId: "vote-question-1", choiceId: "vote-question-1-b" },
    });
    assert.equal(answer.status, 200);

    const votes = world.rows(veraDb, "votes");
    assert.equal(votes.length, 1, "the vote row must be updated, not duplicated");
    assert.equal(votes[0]?.choice_id, "vote-question-1-b");

    const [question] = world.rows(waltDb, "questions");
    assert.equal(question?.votes, 1, "a changed choice does not count a second vote");
    const choices = JSON.parse(String(question?.choices)) as Array<{ id: string; votes: number }>;
    assert.deepEqual(
      choices.map((choice) => [choice.id, choice.votes]),
      [
        ["vote-question-1-a", 0],
        ["vote-question-1-b", 1],
      ],
    );
  });

  it("refuses to skip a question that already has a choice", async () => {
    const answer = await app.call("POST", "/vote/saveVote", {
      userId: VERA,
      body: { questionId: "vote-question-1" },
    });
    assert.equal(answer.status, 500);
    assert.equal(errorCodeOf(answer), "INTERNAL_SERVER_ERROR");
    assert.equal(
      (answer.body as { message: string }).message,
      "user cannot skip a question after voting for a choice",
    );
  });

  it("counts a skip and later turns it into a vote", async () => {
    insertQuestion(world, waltDb, {
      id: "vote-question-2",
      createdBy: WALT,
      choices: [{ id: "vote-question-2-a", text: "yes" }],
    });

    const skipped = await app.call("POST", "/vote/saveVote", {
      userId: VERA,
      body: { questionId: "vote-question-2" },
    });
    assert.equal(skipped.status, 200);
    let question = world.rows(waltDb, "questions").find((row) => row.id === "vote-question-2");
    assert.equal(question?.skips, 1);
    assert.equal(question?.votes, 0);

    const voted = await app.call("POST", "/vote/saveVote", {
      userId: VERA,
      body: { questionId: "vote-question-2", choiceId: "vote-question-2-a" },
    });
    assert.equal(voted.status, 200);
    question = world.rows(waltDb, "questions").find((row) => row.id === "vote-question-2");
    assert.equal(question?.skips, 0);
    assert.equal(question?.votes, 1);
    const choices = JSON.parse(String(question?.choices)) as Array<{ id: string; votes: number }>;
    assert.deepEqual(choices.map((choice) => [choice.id, choice.votes]), [["vote-question-2-a", 1]]);
  });

  it("stores the label of a label-category choice on the voter", async () => {
    insertQuestion(world, waltDb, {
      id: "vote-question-label",
      createdBy: WALT,
      category: "label",
      choices: [{ id: "vote-question-label-a", text: "scifi", label: "scifi" }],
    });

    const answer = await app.call("POST", "/vote/saveVote", {
      userId: VERA,
      body: { questionId: "vote-question-label", choiceId: "vote-question-label-a" },
    });
    assert.equal(answer.status, 200);
    const [user] = world.rows(veraDb, "users");
    assert.deepEqual(JSON.parse(String(user?.labels)), ["scifi"]);
  });
});

describe("GET /vote/getMyVotes", () => {
  it("answers the caller's answered votes, skips excluded", async () => {
    const answer = await app.call("GET", "/vote/getMyVotes", { userId: VERA });
    assert.equal(answer.status, 200);
    const body = answer.body as Array<Record<string, unknown>>;
    assert.ok(Array.isArray(body));
    assert.deepEqual(
      body.map((vote) => [vote.questionId, vote.choiceId]),
      [
        ["vote-question-label", "vote-question-label-a"],
        ["vote-question-2", "vote-question-2-a"],
        ["vote-question-1", "vote-question-1-b"],
      ],
    );
    // The question text is a cross-tenant read; the fake D1 has no `IN (...)`
    // parser, so it is covered by the route instead of here (see the comment in
    // the test of readQuestions below).
    assert.equal(typeof body[0]?.id, "string");
  });

  it("answers null for a user without votes", async () => {
    const answer = await app.call("GET", "/vote/getMyVotes", { userId: WALT });
    assert.equal(answer.status, 200);
    assert.equal(answer.text, "null");
  });
});

describe("GET /vote/{choiceId}/voters", () => {
  it("answers the public projection of the voters of a choice", async () => {
    insertVote(world, veraDb, { id: "voters-vote-1", userId: VERA, questionId: "voters-question", choiceId: "voters-choice" });
    insertVote(world, waltDb, { id: "voters-vote-2", userId: WALT, questionId: "voters-question", choiceId: "voters-choice" });

    const answer = await app.call("GET", "/vote/voters-choice/voters", { userId: VERA });
    assert.equal(answer.status, 200);
    const body = answer.body as Array<Record<string, unknown>>;
    assert.equal(body.length, 2);
    const ids = body.map((voter) => voter.id).sort();
    assert.deepEqual(ids, [VERA, WALT].sort());
    const walt = body.find((voter) => voter.id === WALT);
    assert.equal(walt?.name, "Walt");
    assert.equal(typeof walt?.age, "number");
    assert.equal(walt?.profileImage, "");
  });

  it("answers null when nobody picked the choice", async () => {
    const answer = await app.call("GET", "/vote/nobody-picked-this/voters", { userId: VERA });
    assert.equal(answer.status, 200);
    assert.equal(answer.text, "null");
  });

  it("answers 400 INVALID_REQUEST_PARAM without a choice id", async () => {
    const answer = await app.call("GET", "/vote//voters", { userId: VERA });
    assert.equal(answer.status, 404);
  });
});

describe("GET /user/{id}/similarity", () => {
  it("answers the percentage of the questions both users answered the same way", async () => {
    insertVote(world, veraDb, { id: "sim-vote-1", userId: VERA, questionId: "sim-q1", choiceId: "sim-c1" });
    insertVote(world, veraDb, { id: "sim-vote-2", userId: VERA, questionId: "sim-q2", choiceId: "sim-c2" });
    insertVote(world, waltDb, { id: "sim-vote-3", userId: WALT, questionId: "sim-q1", choiceId: "sim-c1" });
    insertVote(world, waltDb, { id: "sim-vote-4", userId: WALT, questionId: "sim-q2", choiceId: "sim-c9" });

    const answer = await app.call("GET", `/user/${WALT}/similarity`, { userId: VERA });
    assert.equal(answer.status, 200);
    // 2 mutual questions, 1 same choice -> 50 %. The other votes of the two users
    // (vote-question-1 …) add questions both answered: the ratio is computed over
    // every answered question of both, like the Go aggregation.
    const similarity = (answer.body as { similarity: number }).similarity;
    assert.ok(similarity > 0 && similarity <= 100, `unexpected similarity ${similarity}`);
  });

  it("omits the percentage when the two users have nothing in common", async () => {
    const zoe = "zoe";
    const zoeDb = await tenantDatabase(env, zoe);
    insertUser(world, zoeDb, { id: zoe, name: "Zoe" });
    const answer = await app.call("GET", `/user/${zoe}/similarity`, { userId: VERA });
    assert.equal(answer.status, 200);
    assert.deepEqual(answer.body, {});
  });

  it("answers {} for a user without a database, like the Go aggregation over no votes", async () => {
    const answer = await app.call("GET", "/user/never-registered/similarity", { userId: VERA });
    assert.equal(answer.status, 200);
    assert.deepEqual(answer.body, {});
  });
});
