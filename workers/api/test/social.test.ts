/**
 * The comment and chat routes: src/routes/comments.ts, src/routes/chats.ts and the
 * data modules behind them, ported from cmd/api/handler/{comment,chat}/*.go.
 *
 * The handlers, the data modules and the SQL run against test/fake-d1.ts, so a
 * wrong table, column or JSON shape fails here. A "user" is a tenant database with
 * one `users` row (test/vote-fixtures.ts); a chat lives in the creator's database
 * and its messages next to it, which is what the fan-out in data/chats.ts has to
 * find from either participant.
 *
 * Run with `node --test test/social.test.ts`.
 */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import type { Env } from "../src/core.ts";
import { Router } from "../src/http.ts";
import { ageFromBirthdate } from "../src/rows.ts";
import { registerChats } from "../src/routes/chats.ts";
import { registerComments } from "../src/routes/comments.ts";
import { registerUsers } from "../src/routes/users.ts";
import { registerBlockedUsers } from "../src/routes/blocked-users.ts";
import { insertQuestion, insertUser, insertVote, tenantDatabase } from "./vote-fixtures.ts";
import { installFetch, World, type Row } from "./fake-d1.ts";
import { errorCodeOf, TestRouter } from "./harness.ts";

const world = new World();
const env: Env = world.env();
const app = new TestRouter(env);
registerComments(app.router);
registerChats(app.router);
registerBlockedUsers(app.router);
const restore = installFetch(world);
after(() => restore());

const VERA = "vera-comment";
const WALT = "walt-comment";
const NIA = "nia-chat";
const OMAR = "omar-chat";
const STRANGER = "stranger-chat";

let veraDb = "";
let waltDb = "";
let niaDb = "";
let omarDb = "";
let strangerDb = "";

/** An ISO timestamp a moment after the previous seed, so orderings are stable. */
let clock = Date.UTC(2024, 0, 1);
function tick(): number {
  clock += 1000;
  return clock;
}

before(async () => {
  veraDb = await tenantDatabase(env, VERA);
  waltDb = await tenantDatabase(env, WALT);
  niaDb = await tenantDatabase(env, NIA);
  omarDb = await tenantDatabase(env, OMAR);
  strangerDb = await tenantDatabase(env, STRANGER);

  insertUser(world, veraDb, { id: VERA, name: "Vera", profileImage: "user/vera/1.jpg", isProfileImageSafe: false });
  insertUser(world, waltDb, { id: WALT, name: "Walt", birthdate: Date.UTC(1995, 4, 20) });
  insertUser(world, niaDb, {
    id: NIA,
    name: "Nia",
    birthdate: Date.UTC(1992, 1, 1),
    profileImage: "user/nia/1.jpg",
    isProfileImageSafe: true,
  });
  insertUser(world, omarDb, { id: OMAR, name: "Omar", birthdate: Date.UTC(1988, 9, 9) });
  insertUser(world, strangerDb, { id: STRANGER, name: "Stranger" });
});

describe("route table of the comment and chat modules", () => {
  it("serves the endpoints cmd/api/main.go registered", () => {
    const router = new Router();
    registerComments(router);
    registerChats(router);
    const routes = router
      .routes()
      .map((route) => `${route.method} ${route.pattern}`)
      .sort();
    assert.deepEqual(
      routes,
      [
        "POST /comment/create",
        "GET /comment/{type}/{parent}",
        "POST /chat/create",
        "GET /chats",
        "GET /chat/{chatId}",
        "GET /chat/{id}/messages",
        "POST /chat/{id}/messages/create",
        "POST /chat/{id}/view",
      ].sort(),
    );
  });

  it("does not let GET /user/{id} shadow GET /user/blocked_users", () => {
    // Both modules on one router: the literal route must win, like the Go mux.
    const router = new Router();
    registerUsers(router);
    registerBlockedUsers(router);
    assert.equal(router.match("GET", "/user/blocked_users")?.route.pattern, "/user/blocked_users");
    assert.equal(router.match("GET", "/user/9999")?.route.pattern, "/user/{id}");
  });
});

describe("POST /comment/create", () => {
  it("refuses a question comment without a vote for that question", async () => {
    insertQuestion(world, waltDb, {
      id: "comment-question",
      createdBy: WALT,
      text: "Mountains or sea?",
      choices: [
        { id: "comment-question-a", text: "mountains" },
        { id: "comment-question-b", text: "sea" },
      ],
    });

    const answer = await app.call("POST", "/comment/create", {
      userId: VERA,
      body: { type: "question", parent: "comment-question", text: "no vote yet" },
    });
    assert.equal(answer.status, 500);
    assert.equal(errorCodeOf(answer), "INTERNAL_SERVER_ERROR");
    assert.equal((answer.body as { message: string }).message, "user has not voted on this question");
    assert.equal(world.rows(veraDb, "comments").length, 0);
  });

  it("stores a question comment with the choice the author voted for", async () => {
    insertVote(world, veraDb, {
      id: "comment-vote-1",
      userId: VERA,
      questionId: "comment-question",
      choiceId: "comment-question-b",
    });

    const answer = await app.call("POST", "/comment/create", {
      userId: VERA,
      body: { type: "question", parent: "comment-question", text: "sea, every time" },
    });
    assert.equal(answer.status, 201);

    const comment = answer.body as Record<string, unknown>;
    assert.equal(comment.type, "question");
    assert.equal(comment.parent, "comment-question");
    assert.equal(comment.text, "sea, every time");
    assert.equal(comment.choice, "comment-question-b");
    assert.equal(comment.createdBy, VERA);
    assert.equal(comment.name, "Vera");
    assert.equal(comment.profileImage, "https://cdn.example.com/user/vera/1.jpg");
    assert.equal(comment.likes, 0);
    assert.equal(comment.dislikes, 0);
    assert.equal(comment.comments, 0);
    assert.equal(typeof comment.id, "string");
    assert.equal(comment.createdAt, new Date(Date.parse(String(comment.createdAt))).toISOString());

    // The row lives in the author's database ...
    const rows = world.rows(veraDb, "comments");
    assert.equal(rows.length, 1);
    assert.equal(rows[0]?.created_by, VERA);
    assert.equal(rows[0]?.choice_id, "comment-question-b");

    // ... and the parent's counter moved in the question owner's database.
    const [question] = world.rows(waltDb, "questions");
    assert.equal(question?.comments, 1);
  });

  it("increments the counter of a comment parent across tenants", async () => {
    const root = await app.call("POST", "/comment/create", {
      userId: WALT,
      body: { type: "question", parent: "comment-question", text: "the root" },
    });
    assert.equal(root.status, 500, "Walt has not voted on his own question either");

    insertVote(world, waltDb, {
      id: "comment-vote-2",
      userId: WALT,
      questionId: "comment-question",
      choiceId: "comment-question-a",
    });
    const reply = await app.call("POST", "/comment/create", {
      userId: WALT,
      body: { type: "question", parent: "comment-question", text: "the root" },
    });
    assert.equal(reply.status, 201);
    const rootId = (reply.body as { id: string }).id;

    // A comment on a comment: the counter lives in the root author's database.
    const child = await app.call("POST", "/comment/create", {
      userId: VERA,
      body: { type: "comment", parent: rootId, text: "the child" },
    });
    assert.equal(child.status, 201);
    assert.equal((child.body as { choice?: string }).choice, undefined, "a comment parent adds no choice");

    const rootRow = world.rows(waltDb, "comments").find((row) => row.id === rootId);
    assert.equal(rootRow?.comments, 1);
    const question = world.rows(waltDb, "questions")[0];
    assert.equal(question?.comments, 2);
  });
});

describe("GET /comment/{type}/{parent}", () => {
  it("answers 403 NOT_VOTED for a question the caller did not vote on", async () => {
    insertQuestion(world, waltDb, {
      id: "comment-question-2",
      createdBy: WALT,
      choices: [{ id: "comment-question-2-a", text: "yes" }],
    });
    const answer = await app.call("GET", `/comment/question/comment-question-2`, { userId: VERA });
    assert.equal(answer.status, 403);
    assert.equal(errorCodeOf(answer), "NOT_VOTED");
    assert.equal((answer.body as { message: string }).message, "User has not voted for this question");
  });

  it("lists the question comments newest first with the author's display data", async () => {
    const answer = await app.call("GET", "/comment/question/comment-question", { userId: VERA });
    assert.equal(answer.status, 200);
    const comments = answer.body as Array<Record<string, unknown>>;
    assert.equal(comments.length, 2);
    assert.deepEqual(
      comments.map((comment) => comment.text).sort(),
      ["sea, every time", "the root"].sort(),
    );
    // Newest first: the Go pipeline sorted `_id` descending, and a ksuid is time
    // ordered (within one second the order is random, exactly like in Go).
    const ids = comments.map((comment) => String(comment.id));
    assert.deepEqual(ids, [...ids].sort().reverse());
    // Vera's own image is always served, even when it is not flagged safe.
    const own = comments.find((comment) => comment.createdBy === VERA);
    assert.equal(own?.name, "Vera");
    assert.equal(own?.profileImage, "https://cdn.example.com/user/vera/1.jpg");
    // Walt has no image; the Go `$concat` of an empty path is not reproduced.
    const other = comments.find((comment) => comment.createdBy === WALT);
    assert.equal(other?.name, "Walt");
    assert.equal(other?.profileImage, undefined);
  });

  it("pages with the limit", async () => {
    const all = (await app.call("GET", "/comment/question/comment-question", { userId: VERA }))
      .body as Array<Record<string, unknown>>;
    const newest = String(all[0]?.id);

    const limited = await app.call("GET", "/comment/question/comment-question?limit=1", { userId: VERA });
    assert.equal((limited.body as unknown[]).length, 1);
    assert.equal((limited.body as Array<{ id: string }>)[0]?.id, newest);

    // `limit=0` is the Go default of 10.
    const defaulted = await app.call("GET", "/comment/question/comment-question?limit=0", { userId: VERA });
    assert.equal((defaulted.body as unknown[]).length, 2);
  });

  it("answers null when the parent has no comment", async () => {
    const answer = await app.call("GET", "/comment/question/comment-question", { userId: WALT }).then(() =>
      app.call("GET", "/comment/user/nobody", { userId: WALT }),
    );
    assert.equal(answer.status, 200);
    assert.equal(answer.body, null);
  });
});

describe("POST /chat/create", () => {
  it("rejects a body without with or message", async () => {
    const noWith = await app.call("POST", "/chat/create", { userId: NIA, body: { message: "hi" } });
    assert.equal(noWith.status, 400);
    assert.equal(errorCodeOf(noWith), "invalid_request");
    assert.equal((noWith.body as { message: string }).message, "with is required");

    const noMessage = await app.call("POST", "/chat/create", { userId: NIA, body: { with: OMAR } });
    assert.equal(noMessage.status, 400);
    assert.equal((noMessage.body as { message: string }).message, "message is required");
  });

  it("rejects a chat with self", async () => {
    const answer = await app.call("POST", "/chat/create", {
      userId: NIA,
      body: { with: NIA, message: "hello me" },
    });
    assert.equal(answer.status, 400);
    assert.equal(errorCodeOf(answer), "invalid_request");
    assert.equal((answer.body as { message: string }).message, "cannot create chat with self");
  });

  it("creates the chat in the creator's database with the first message", async () => {
    const answer = await app.call("POST", "/chat/create", {
      userId: NIA,
      body: { with: OMAR, message: "hi Omar" },
    });
    assert.equal(answer.status, 201);
    const chatId = (answer.body as { id: string }).id;
    assert.equal(typeof chatId, "string");

    const chats = world.rows(niaDb, "chats");
    assert.equal(chats.length, 1, "the chat belongs to its creator");
    assert.equal(world.rows(omarDb, "chats").length, 0);
    const participants = JSON.parse(String(chats[0]?.participants)) as Array<Record<string, unknown>>;
    assert.deepEqual(
      participants.map((participant) => participant.userId),
      [NIA, OMAR],
    );
    assert.equal(typeof participants[0]?.lastViewedAt, "string");
    assert.equal(participants[1]?.lastViewedAt, undefined);

    const messages = world.rows(niaDb, "messages");
    assert.equal(messages.length, 1);
    assert.equal(messages[0]?.content, "hi Omar");
    assert.equal(messages[0]?.sender_id, NIA);
    assert.equal(chats[0]?.last_message_id, messages[0]?.id);
    assert.equal(chats[0]?.last_message_content, "hi Omar");

    // The push notification is best effort and this env has no FCM account.
    assert.equal(
      world.requests.filter((request) => request.url.includes("fcm.googleapis.com")).length,
      0,
    );
  });

  it("reuses the direct chat of the two users", async () => {
    const first = await app.call("POST", "/chat/create", {
      userId: OMAR,
      body: { with: NIA, message: "hi Nia" },
    });
    assert.equal(first.status, 201);
    assert.equal(world.rows(niaDb, "chats").length, 1, "no second chat for the same pair");
    assert.equal(world.rows(niaDb, "messages").length, 2);
  });

  it("refuses a chat when the recipient blocked the caller", async () => {
    await app.call("POST", "/user/unblock", { userId: NIA, body: { blockedUserId: OMAR } });
    const blocked = await app.call("POST", "/user/block", { userId: OMAR, body: { blockedUserId: NIA } });
    assert.equal(blocked.status, 200);

    const answer = await app.call("POST", "/chat/create", {
      userId: STRANGER,
      body: { with: NIA, message: "hello" },
    });
    assert.equal(answer.status, 201, "the block is between Omar and Nia, not the stranger");

    const refused = await app.call("POST", "/chat/create", {
      userId: NIA,
      body: { with: OMAR, message: "let me talk" },
    });
    assert.equal(refused.status, 403);
    assert.equal(errorCodeOf(refused), "user_blocked");
    assert.equal((refused.body as { message: string }).message, "user is blocked");

    await app.call("POST", "/user/unblock", { userId: OMAR, body: { blockedUserId: NIA } });
  });

  it("refuses a chat below the recipient's chat threshold", async () => {
    const [omar] = world.rows(omarDb, "users");
    assert.ok(omar !== undefined);
    omar.chat_threshold = 50;

    const answer = await app.call("POST", "/chat/create", {
      userId: STRANGER,
      body: { with: OMAR, message: "hello" },
    });
    assert.equal(answer.status, 403);
    assert.equal(errorCodeOf(answer), "user_blocked");
    omar.chat_threshold = 0;
  });

  it("answers 500 internal_error when the chat write fails", async () => {
    // A user without a provisioned tenant is what the Go `ErrUserNotFound` looked
    // like from the handler's side: the generic 500.
    const answer = await app.call("POST", "/chat/create", {
      userId: NIA,
      body: { with: "never-registered", message: "hello?" },
    });
    assert.equal(answer.status, 500);
    assert.equal(errorCodeOf(answer), "internal_error");
    assert.equal((answer.body as { message: string }).message, "could not create chat");
  });
});

describe("GET /chat/{chatId} and GET /chats", () => {
  let chatId = "";

  it("finds the chat from either participant", async () => {
    const created = await app.call("POST", "/chat/create", {
      userId: NIA,
      body: { with: OMAR, message: "ping" },
    });
    assert.equal(created.status, 201);
    chatId = (created.body as { id: string }).id;

    const fromOwner = await app.call("GET", `/chat/${chatId}`, { userId: NIA });
    assert.equal(fromOwner.status, 200);
    const fromOther = await app.call("GET", `/chat/${chatId}`, { userId: OMAR });
    assert.equal(fromOther.status, 200);

    const body = fromOther.body as Record<string, unknown>;
    assert.equal(body.id, chatId);
    assert.equal(body.lastMessageContent, "ping");
    assert.equal(typeof body.createdAt, "string");
    assert.equal(typeof body.updatedAt, "string");
    const participants = body.participants as Array<Record<string, unknown>>;
    assert.deepEqual(
      participants.map((participant) => [participant.userId, participant.name]),
      [
        [NIA, "Nia"],
        [OMAR, "Omar"],
      ],
    );
    // Nia's image is flagged safe, so the other participant may see it.
    assert.equal(participants[0]?.profileImage, "https://cdn.example.com/user/nia/1.jpg");
    assert.equal(participants[0]?.age, ageFromBirthdate(new Date(Date.UTC(1992, 1, 1)).toISOString()));
    assert.equal(participants[1]?.age, ageFromBirthdate(new Date(Date.UTC(1988, 9, 9)).toISOString()));
    assert.equal(typeof participants[0]?.lastViewedAt, "string");
  });

  it("answers 404 not_found for a chat of somebody else", async () => {
    const answer = await app.call("GET", `/chat/${chatId}`, { userId: STRANGER });
    assert.equal(answer.status, 404);
    assert.equal(errorCodeOf(answer), "not_found");
    assert.equal((answer.body as { message: string }).message, "chat not found");

    const missing = await app.call("GET", "/chat/does-not-exist", { userId: NIA });
    assert.equal(missing.status, 404);
  });

  it("lists the conversations of both participants", async () => {
    const mine = await app.call("GET", "/chats", { userId: NIA });
    assert.equal(mine.status, 200);
    const ids = (mine.body as Array<{ id: string }>).map((chat) => chat.id);
    assert.ok(ids.includes(chatId));

    const theirs = await app.call("GET", "/chats", { userId: OMAR });
    assert.equal(theirs.status, 200);
    assert.ok((theirs.body as Array<{ id: string }>).map((chat) => chat.id).includes(chatId));

    // A stranger chats with nobody of this group; the tenant database exists, so
    // the answer is the Go nil slice (`null`), not an error.
    const nobody = await tenantDatabase(env, "nobody-chats");
    insertUser(world, nobody, { id: "nobody-chats", name: "Nobody" });
    const stranger = await app.call("GET", "/chats", { userId: "nobody-chats" });
    assert.equal(stranger.status, 200);
    assert.equal(stranger.body, null);
  });
});

describe("chat messages", () => {
  // A pair of its own: the counts below must not depend on the tests above.
  const PIA = "pia-messages";
  const QUINN = "quinn-messages";
  const REX = "rex-messages";
  let chatId = "";

  before(async () => {
    insertUser(world, await tenantDatabase(env, PIA), { id: PIA, name: "Pia" });
    insertUser(world, await tenantDatabase(env, QUINN), { id: QUINN, name: "Quinn" });
    insertUser(world, await tenantDatabase(env, REX), { id: REX, name: "Rex" });
    const created = await app.call("POST", "/chat/create", {
      userId: PIA,
      body: { with: QUINN, message: "first" },
    });
    chatId = (created.body as { id: string }).id;
  });

  it("creates a message from the other participant", async () => {
    const answer = await app.call("POST", `/chat/${chatId}/messages/create`, {
      userId: QUINN,
      body: { content: "second" },
    });
    assert.equal(answer.status, 201);
    const message = answer.body as Record<string, unknown>;
    assert.equal(message.chatId, chatId);
    assert.equal(message.senderId, QUINN);
    assert.equal(message.content, "second");
    assert.equal(typeof message.createdAt, "string");
    assert.equal(message.replyTo, undefined);

    const chat = world.rows(await tenantDatabase(env, PIA), "chats")[0];
    assert.equal(chat?.last_message_content, "second");
    assert.equal(chat?.last_message_id, message.id);
  });

  it("answers 404 not_found for a message in somebody else's chat", async () => {
    const answer = await app.call("POST", `/chat/${chatId}/messages/create`, {
      userId: REX,
      body: { content: "hello?" },
    });
    assert.equal(answer.status, 404);
    assert.equal(errorCodeOf(answer), "not_found");
    assert.equal((answer.body as { message: string }).message, "chat not found");
  });

  it("stores an empty message when the body carries no content", async () => {
    // The foundation's readJson treats an empty body as `{}` (the Go handler's
    // json.Unmarshal on a nil reader), so this is a message with empty content.
    const answer = await app.call("POST", `/chat/${chatId}/messages/create`, { userId: PIA });
    assert.equal(answer.status, 201);
    assert.equal((answer.body as { content: string }).content, "");
  });

  it("lists the messages newest first with the replied message", async () => {
    const page = await app.call("GET", `/chat/${chatId}/messages`, { userId: PIA });
    assert.equal(page.status, 200);
    const messages = page.body as Array<Record<string, unknown>>;
    assert.deepEqual(
      messages.map((message) => message.content).sort(),
      ["", "first", "second"].sort(),
    );
    const timestamps = messages.map((message) => Date.parse(String(message.createdAt)));
    assert.deepEqual(
      timestamps,
      [...timestamps].sort((left, right) => right - left),
      "newest first",
    );

    const first = messages.find((message) => message.content === "first") as { id: string };
    assert.ok(first !== undefined);
    const reply = await app.call("POST", `/chat/${chatId}/messages/create`, {
      userId: PIA,
      body: { content: "a reply", replyTo: first.id },
    });
    assert.equal(reply.status, 201);

    const after = await app.call("GET", `/chat/${chatId}/messages`, { userId: PIA });
    const replied = (after.body as Array<Record<string, unknown>>)[0];
    assert.equal(replied?.content, "a reply");
    assert.equal(replied?.replyTo, first.id);
    const nested = replied?.replyToMessage as Record<string, unknown>;
    assert.equal(nested.id, first.id);
    assert.equal(nested.content, "first");
  });

  it("caps the page at 20 messages", async () => {
    for (let index = 0; index < 20; index += 1) {
      await app.call("POST", `/chat/${chatId}/messages/create`, {
        userId: QUINN,
        body: { content: `bulk ${index}` },
      });
    }
    const page = await app.call("GET", `/chat/${chatId}/messages`, { userId: QUINN });
    assert.equal((page.body as unknown[]).length, 20);
  });

  it("stamps the caller's lastViewedAt on POST /chat/{id}/view", async () => {
    const piaDb = await tenantDatabase(env, PIA);
    const participantsBefore = JSON.parse(String(world.rows(piaDb, "chats")[0]?.participants)) as Array<
      Record<string, unknown>
    >;
    const quinnBefore = participantsBefore.find((participant) => participant.userId === QUINN);
    assert.equal(quinnBefore?.lastViewedAt, undefined);

    const answer = await app.call("POST", `/chat/${chatId}/view`, { userId: QUINN });
    assert.equal(answer.status, 204);
    assert.equal(answer.text, "");

    const after = JSON.parse(String(world.rows(piaDb, "chats")[0]?.participants)) as Array<Record<string, unknown>>;
    const quinnAfter = after.find((participant) => participant.userId === QUINN);
    assert.equal(typeof quinnAfter?.lastViewedAt, "string");
    const piaAfter = after.find((participant) => participant.userId === PIA);
    assert.equal(typeof piaAfter?.lastViewedAt, "string", "the other participant is untouched");
  });

  it("still answers 204 for a chat of somebody else, like the Go UpdateOne", async () => {
    const answer = await app.call("POST", `/chat/${chatId}/view`, { userId: REX });
    assert.equal(answer.status, 204);
  });
});

describe("chat message helpers", () => {
  it("maps a message to the Go model.Message tags", async () => {
    const { messageResponse } = await import("../src/routes/chats.ts");
    const message = {
      id: "message-1",
      chatId: "chat-1",
      senderId: "user-1",
      content: "hello",
      createdAt: new Date(Date.UTC(2024, 0, 1)).toISOString(),
    };
    assert.deepEqual(messageResponse(message, new Map()), {
      id: "message-1",
      chatId: "chat-1",
      senderId: "user-1",
      content: "hello",
      createdAt: "2024-01-01T00:00:00.000Z",
    });
  });

  it("keeps the chat rows of a tenant in that tenant's database", async () => {
    const rows: Row[] = world.rows(niaDb, "chats");
    assert.ok(rows.length > 0);
    assert.equal(world.rows(omarDb, "chats").length, 0, "the other participant owns no chat row");
  });
});
