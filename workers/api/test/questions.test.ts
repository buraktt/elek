/**
 * The question routes of src/routes/questions.ts and their response shapes,
 * ported from cmd/api/handler/question/*.go.
 *
 * Runs against test/fake-d1.ts (real handlers, real SQL), where every user and
 * question lives in the one shared data database: the questions are created by
 * one user and the caller is another, the cross-user read the Worker has to do.
 *
 * Run with `node --test test/questions.test.ts`.
 */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import type { Env } from "../src/core.ts";
import { registerAll, insertQuestion, insertUser, insertVote } from "./vote-fixtures.ts";
import { installFetch, World } from "./fake-d1.ts";
import { errorCodeOf, TestRouter } from "./harness.ts";
import { myQuestionResponse, nextQuestionResponse } from "../src/routes/questions.ts";
import { nextQuestionAcrossCategories } from "../src/data/questions.ts";
import type { Question, User } from "../src/rows.ts";

const world = new World();
const env: Env = world.env();
const app = new TestRouter(env);
registerAll(app.router);
const restore = installFetch(world);
after(() => restore());

const ANNA = "anna";
const BRUNO = "bruno";
const CARLA = "carla";

before(() => {
  insertUser(world, { id: ANNA, name: "Anna", categories: ["music"], labels: [] });
  insertUser(world, { id: BRUNO, name: "Bruno", profileImage: "user/bruno/p.jpg", isProfileImageSafe: true });
  insertUser(world, { id: CARLA, name: "Carla", categories: [] });
});

describe("response shapes", () => {
  const question: Question = {
    id: "question-1",
    isActive: true,
    text: "Which one?",
    choices: [
      { id: "choice-1", text: "this", votes: 3 },
      { id: "choice-2", text: "that", votes: 0 },
    ],
    category: "music",
    votes: 3,
    skips: 1,
    likes: 2,
    dislikes: 4,
    comments: 5,
    createdAt: "2024-01-02T03:04:05.000Z",
    createdBy: BRUNO,
  };

  it("nextQuestionResponse is model.NextQuestion", () => {
    assert.deepEqual(nextQuestionResponse(question), {
      id: "question-1",
      text: "Which one?",
      choices: [
        { id: "choice-1", text: "this" },
        { id: "choice-2", text: "that" },
      ],
      category: "music",
    });
  });

  it("nextQuestionResponse keeps Go's null for a question without choices", () => {
    assert.deepEqual(nextQuestionResponse({ ...question, choices: [] }).choices, null);
  });

  it("myQuestionResponse is model.MyQuestion, with the per-user fields inline", () => {
    const creator: User = {
      id: BRUNO,
      isActive: true,
      name: "Bruno",
      categories: [],
      labels: [],
      likes: 0,
      dislikes: 0,
      comments: 0,
      chats: [],
      profileImage: "user/bruno/p.jpg",
      isProfileImageSafe: true,
      chatThreshold: 0,
      notifyOnPublish: false,
      notifyOnFollow: false,
      notifyOnReply: false,
    };
    const body = myQuestionResponse(env, question, creator, ANNA, {
      choice: "choice-1",
      reaction: "like",
      isFollowing: true,
    });
    assert.deepEqual(body, {
      id: "question-1",
      text: "Which one?",
      category: "music",
      createdAt: "2024-01-02T03:04:05.000Z",
      choices: [
        { id: "choice-1", text: "this", votes: 3 },
        { id: "choice-2", text: "that", votes: 0 },
      ],
      votes: 3,
      likes: 2,
      dislikes: 4,
      skips: 1,
      comments: 5,
      createdBy: BRUNO,
      createdByName: "Bruno",
      createdByProfileImage: "https://cdn.example.com/user/bruno/p.jpg",
      choice: "choice-1",
      reaction: "like",
      isFollowing: true,
    });
  });

  it("leaves the omitempty fields out and hides an unsafe profile image", () => {
    const creator: User = {
      id: BRUNO,
      isActive: true,
      name: "",
      categories: [],
      labels: [],
      likes: 0,
      dislikes: 0,
      comments: 0,
      chats: [],
      profileImage: "user/bruno/p.jpg",
      isProfileImageSafe: false,
      chatThreshold: 0,
      notifyOnPublish: false,
      notifyOnFollow: false,
      notifyOnReply: false,
    };
    const body = myQuestionResponse(env, { ...question, choices: [] }, creator, ANNA, { isFollowing: false });
    assert.equal("choice" in body, false);
    assert.equal("reaction" in body, false);
    assert.equal("createdByName" in body, false);
    assert.equal("createdByProfileImage" in body, false);
    assert.equal(body.isFollowing, false);
    assert.deepEqual(body.choices, []);
  });
});

describe("GET /question/{questionId}/forVote", () => {
  it("answers the question of another user without any user state", async () => {
    insertQuestion(world, {
      id: "forvote-1",
      createdBy: BRUNO,
      text: "Coffee or tea?",
      category: "food",
      choices: [
        { id: "forvote-1-a", text: "coffee", votes: 4 },
        { id: "forvote-1-b", text: "tea" },
      ],
    });

    const answer = await app.call("GET", "/question/forvote-1/forVote", { userId: ANNA });
    assert.equal(answer.status, 200);
    assert.deepEqual(answer.body, {
      id: "forvote-1",
      text: "Coffee or tea?",
      choices: [
        { id: "forvote-1-a", text: "coffee" },
        { id: "forvote-1-b", text: "tea" },
      ],
      category: "food",
    });
  });

  it("answers 404 QUESTION_NOT_FOUND for an unknown question", async () => {
    const answer = await app.call("GET", "/question/nope/forVote", { userId: ANNA });
    assert.equal(answer.status, 404);
    assert.equal(errorCodeOf(answer), "QUESTION_NOT_FOUND");
    assert.equal((answer.body as { message: string }).message, "Question not found");
  });
});

describe("GET /question/{questionId}", () => {
  it("answers 403 NOT_VOTED until the caller answered the question", async () => {
    insertQuestion(world, {
      id: "myquestion-1",
      createdBy: BRUNO,
      text: "Cat or dog?",
      votes: 1,
      choices: [
        { id: "myquestion-1-a", text: "cat", votes: 1 },
        { id: "myquestion-1-b", text: "dog" },
      ],
    });

    const denied = await app.call("GET", "/question/myquestion-1", { userId: ANNA });
    assert.equal(denied.status, 403);
    assert.equal(errorCodeOf(denied), "NOT_VOTED");
    assert.equal((denied.body as { message: string }).message, "User has not voted for this question");

    insertVote(world, { id: "myquestion-1-vote", userId: ANNA, questionId: "myquestion-1", choiceId: "myquestion-1-a" });
    const answer = await app.call("GET", "/question/myquestion-1", { userId: ANNA });
    assert.equal(answer.status, 200);
    const body = answer.body as Record<string, unknown>;
    assert.equal(body.id, "myquestion-1");
    assert.equal(body.choice, "myquestion-1-a");
    assert.equal(body.createdByName, "Bruno");
    assert.equal(body.createdByProfileImage, "https://cdn.example.com/user/bruno/p.jpg");
    assert.equal(body.isFollowing, false);
    assert.equal(body.votes, 1);
    assert.deepEqual(body.choices, [
      { id: "myquestion-1-a", text: "cat", votes: 1 },
      { id: "myquestion-1-b", text: "dog", votes: 0 },
    ]);
  });

  it("answers 404 QUESTION_NOT_FOUND for an unknown question", async () => {
    const answer = await app.call("GET", "/question/unknown-question", { userId: ANNA });
    assert.equal(answer.status, 404);
    assert.equal(errorCodeOf(answer), "QUESTION_NOT_FOUND");
  });
});

describe("GET /question/getLastQuestion", () => {
  it("answers null when the caller has no vote", async () => {
    const answer = await app.call("GET", "/question/getLastQuestion", { userId: CARLA });
    assert.equal(answer.status, 200);
    assert.equal(answer.text, "null");
  });

  it("answers null when the newest vote is a skip", async () => {
    insertQuestion(world, {
      id: "last-skip-question",
      createdBy: ANNA,
      text: "Skipped?",
      choices: [{ id: "last-skip-choice", text: "yes" }],
    });
    insertVote(world, {
      id: "last-skip-vote",
      userId: ANNA,
      questionId: "last-skip-question",
      createdAt: Date.now() + 1000,
    });
    const answer = await app.call("GET", "/question/getLastQuestion", { userId: ANNA });
    assert.equal(answer.status, 200);
    assert.equal(answer.text, "null");
  });

  it("answers the MyQuestion of the newest vote, wherever the question was created", async () => {
    insertQuestion(world, {
      id: "last-question",
      createdBy: BRUNO,
      text: "Last one?",
      choices: [
        { id: "last-question-a", text: "yes", votes: 2 },
        { id: "last-question-b", text: "no" },
      ],
    });
    insertVote(world, {
      id: "last-question-vote",
      userId: ANNA,
      questionId: "last-question",
      choiceId: "last-question-a",
      createdAt: Date.now() + 2000,
    });

    const answer = await app.call("GET", "/question/getLastQuestion", { userId: ANNA });
    assert.equal(answer.status, 200);
    const body = answer.body as Record<string, unknown>;
    assert.equal(body.id, "last-question");
    assert.equal(body.choice, "last-question-a");
    assert.equal(body.text, "Last one?");
  });
});

describe("GET /question/getNextQuestion", () => {
  it("answers 404 NO_MORE_QUESTIONS when the user chose no categories and the catalog is empty", async () => {
    const answer = await app.call("GET", "/question/getNextQuestion", { userId: CARLA });
    assert.equal(answer.status, 404);
    assert.equal(errorCodeOf(answer), "NO_MORE_QUESTIONS");
    assert.equal(
      (answer.body as { message: string }).message,
      "No more questions available in the selected categories.",
    );
  });

  it("falls back to the active catalog categories when the user chose none", async () => {
    const ivy = "ivy";
    insertUser(world, { id: ivy, name: "Ivy", categories: [] });
    const now = Date.now();
    world.insert("categories", { id: "fallbackcat", label: "Fallback", created_at: now, updated_at: now, is_active: 1 });
    world.insert("categories", { id: "offcat", label: "Off", created_at: now, updated_at: now, is_active: 0 });
    insertQuestion(world, {
      id: "off-1",
      createdBy: ivy,
      category: "offcat",
      choices: [{ id: "off-1-a", text: "a" }],
    });
    insertQuestion(world, {
      id: "fallback-1",
      createdBy: ivy,
      category: "fallbackcat",
      choices: [{ id: "fallback-1-a", text: "a" }],
    });
    const answer = await app.call("GET", "/question/getNextQuestion", { userId: ivy });
    assert.equal(answer.status, 200);
    assert.equal((answer.body as { id: string }).id, "fallback-1");
  });

  it("answers the oldest active question of the caller's categories, across users", async () => {
    const dora = "dora";
    insertUser(world, { id: dora, name: "Dora", categories: ["books"], labels: ["scifi"] });
    insertQuestion(world, {
      id: "books-2-new",
      createdBy: dora,
      category: "books",
      text: "Newer",
      choices: [{ id: "books-2-new-a", text: "a" }],
    });
    insertQuestion(world, {
      id: "books-1-old",
      createdBy: dora,
      category: "books",
      text: "Older",
      choices: [{ id: "books-1-old-a", text: "a" }],
    });
    insertQuestion(world, {
      id: "books-3-inactive",
      createdBy: dora,
      category: "books",
      isActive: false,
      choices: [{ id: "books-3-inactive-a", text: "a" }],
    });
    insertQuestion(world, {
      id: "books-4-other-label",
      createdBy: dora,
      category: "books",
      targetLabel: "history",
      choices: [{ id: "books-4-other-label-a", text: "a" }],
    });

    // Ids are ksuids, so `books-1-…` sorts before `books-2-…`: the oldest
    // unanswered question of the category wins.
    const first = await app.call("GET", "/question/getNextQuestion", { userId: dora });
    assert.equal(first.status, 200);
    assert.equal((first.body as { id: string }).id, "books-1-old");

    // Answering the oldest one moves the pick to the next one.
    insertVote(world, { id: "books-1-old-vote", userId: dora, questionId: "books-1-old", choiceId: "books-1-old-a" });
    const second = await app.call("GET", "/question/getNextQuestion", { userId: dora });
    assert.equal(second.status, 200);
    assert.equal((second.body as { id: string }).id, "books-2-new");
  });

  it("visits the selected categories in random order", async () => {
    const gina = "gina";
    insertUser(world, { id: gina, name: "Gina", categories: ["alpha", "beta"] });
    insertQuestion(world, {
      id: "alpha-1",
      createdBy: gina,
      category: "alpha",
      choices: [{ id: "alpha-1-a", text: "a" }],
    });
    insertQuestion(world, {
      id: "beta-1",
      createdBy: gina,
      category: "beta",
      choices: [{ id: "beta-1-a", text: "a" }],
    });

    // Fisher-Yates with 0 swaps index 1 with 0: ["beta","alpha"]. With 0.999
    // nothing moves: ["alpha","beta"].
    const first = await nextQuestionAcrossCategories(env, gina, ["alpha", "beta"], [], () => 0);
    const second = await nextQuestionAcrossCategories(env, gina, ["alpha", "beta"], [], () => 0.999);
    assert.equal(first?.category, "beta");
    assert.equal(second?.category, "alpha");
  });

  it("stops a non-moderator after 30 votes in 24 hours", async () => {
    const hank = "hank";
    insertUser(world, { id: hank, name: "Hank", categories: ["music"] });
    for (let index = 0; index < 30; index += 1) {
      const questionId = `hank-question-${index}`;
      insertQuestion(world, {
        id: questionId,
        createdBy: hank,
        category: "music",
        choices: [{ id: `${questionId}-a`, text: "a" }],
      });
      insertVote(world, {
        id: `hank-vote-${index}`,
        userId: hank,
        questionId,
        choiceId: `${questionId}-a`,
        createdAt: Date.now() - index * 1000,
      });
    }

    const answer = await app.call("GET", "/question/getNextQuestion", { userId: hank });
    assert.equal(answer.status, 400);
    assert.equal(errorCodeOf(answer), "BADGE_NOT_SATISFIED");

    insertQuestion(world, {
      id: "hank-unanswered",
      createdBy: hank,
      category: "music",
      choices: [{ id: "hank-unanswered-a", text: "a" }],
    });
    world.insert("badges", {
      id: "hank-moderator",
      user_id: hank,
      badge: "origamici",
      meta: "{}",
      created_at: Date.now(),
      expires_at: null,
    });
    const moderator = await app.call("GET", "/question/getNextQuestion", { userId: hank });
    assert.equal(moderator.status, 200);
  });

  it("answers 400 BADGE_NOT_SATISFIED while the vote-not-allowed badge is active", async () => {
    const erin = "erin";
    insertUser(world, { id: erin, name: "Erin", categories: ["music"] });
    world.insert("badges", {
      id: "badge-1",
      user_id: erin,
      badge: "kurtlu",
      meta: "{}",
      created_at: Date.now(),
      expires_at: null,
    });

    const answer = await app.call("GET", "/question/getNextQuestion", { userId: erin });
    assert.equal(answer.status, 400);
    assert.equal(errorCodeOf(answer), "BADGE_NOT_SATISFIED");
    assert.equal((answer.body as { message: string }).message, "badge error");
    assert.deepEqual((answer.body as { data: unknown }).data, { mustNotHave: ["kurtlu"] });
  });

  it("ignores an expired badge", async () => {
    const finn = "finn";
    insertUser(world, { id: finn, name: "Finn", categories: ["unused"] });
    world.insert("badges", {
      id: "badge-2",
      user_id: finn,
      badge: "kurtlu",
      meta: "{}",
      created_at: Date.now() - 10_000,
      expires_at: Date.now() - 5_000,
    });

    const answer = await app.call("GET", "/question/getNextQuestion", { userId: finn });
    // The badge is expired, so the gate opens and the (empty) category
    // answers "no more questions".
    assert.equal(answer.status, 404);
    assert.equal(errorCodeOf(answer), "NO_MORE_QUESTIONS");
  });
});
