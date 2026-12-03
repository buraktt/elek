/**
 * The feed routes: src/routes/feeds.ts and src/data/feeds.ts, ported from
 * cmd/api/handler/feed/*.go.
 *
 * Feed items are read from the tenant databases and nothing in the Worker writes
 * them (the Go producer was the async consumer, see the module comment of
 * src/data/feeds.ts), so the rows are seeded here with the JSON `entities` and
 * `users` columns the Go `feed` documents became.
 *
 * Run with `node --test test/feeds.test.ts`.
 */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import type { Env } from "../src/core.ts";
import { Router } from "../src/http.ts";
import { registerFeeds } from "../src/routes/feeds.ts";
import { registerFollowings } from "../src/routes/followings.ts";
import { insertQuestion, insertUser, tenantDatabase } from "./vote-fixtures.ts";
import { installFetch, World, type Row } from "./fake-d1.ts";
import { errorCodeOf, TestRouter } from "./harness.ts";

const world = new World();
const env: Env = world.env();
const app = new TestRouter(env);
registerFeeds(app.router);
registerFollowings(app.router);
const restore = installFetch(world);
after(() => restore());

const MIA = "mia-feed";
const NILS = "nils-feed";
const OLGA = "olga-feed";
const PETE = "pete-feed";

const MIA_DB = 0;
const NILS_DB = 1;
const OLGA_DB = 2;
const PETE_DB = 3;
const databases: string[] = [];

function db(index: number): string {
  return databases[index] ?? "";
}

/** A `feed_items` row, the JSON columns included (pkg/model/feed.go FeedItemDB). */
function insertFeedItem(
  databaseId: string,
  item: {
    id: string;
    type: string;
    entities: string[];
    users: string[];
    question?: string;
    choice?: string;
    comment?: string;
    meta?: Record<string, unknown>;
    createdAt?: number;
  },
): Row {
  const createdAt = item.createdAt ?? Date.UTC(2024, 0, 1);
  const row: Row = {
    id: item.id,
    type: item.type,
    entities: JSON.stringify(item.entities),
    users: JSON.stringify(item.users),
    question: item.question ?? null,
    choice: item.choice ?? null,
    comment: item.comment ?? null,
    meta: JSON.stringify(item.meta ?? {}),
    created_at: createdAt,
  };
  world.rows(databaseId, "feed_items").push(row);
  return row;
}

before(async () => {
  for (const [index, id] of [MIA, NILS, OLGA, PETE].entries()) {
    databases[index] = await tenantDatabase(env, id);
  }
  insertUser(world, db(MIA_DB), { id: MIA, name: "Mia" });
  insertUser(world, db(NILS_DB), {
    id: NILS,
    name: "Nils",
    birthdate: Date.UTC(1993, 2, 3),
    profileImage: "user/nils/1.jpg",
    isProfileImageSafe: true,
  });
  insertUser(world, db(OLGA_DB), {
    id: OLGA,
    name: "Olga",
    birthdate: Date.UTC(1999, 8, 9),
    profileImage: "user/olga/1.jpg",
    isProfileImageSafe: false,
  });
  insertUser(world, db(PETE_DB), { id: PETE, name: "Pete" });

  insertQuestion(world, db(NILS_DB), {
    id: "feed-question",
    createdBy: NILS,
    text: "Coffee or tea?",
    choices: [
      { id: "feed-question-a", text: "coffee" },
      { id: "feed-question-b", text: "tea" },
    ],
  });
  world.rows(db(NILS_DB), "comments").push({
    id: "feed-comment",
    type: "question",
    parent_id: "feed-question",
    text: "tea, obviously",
    choice_id: "feed-question-b",
    created_by: OLGA,
    name: "Olga",
    profile_image: null,
    likes: 0,
    dislikes: 0,
    comments: 0,
    created_at: Date.UTC(2024, 0, 1),
  } satisfies Row);

  // A vote item in Olga's database (she voted on Nils' question) ...
  insertFeedItem(db(OLGA_DB), {
    id: "feed-c",
    type: "vote",
    entities: [MIA, OLGA],
    users: [OLGA],
    question: "feed-question",
    choice: "feed-question-b",
  });
  // ... a comment item in Nils' database ...
  insertFeedItem(db(NILS_DB), {
    id: "feed-b",
    type: "comment",
    entities: ["feed-question", OLGA],
    users: [OLGA],
    question: "feed-question",
    comment: "feed-comment",
  });
  // ... and a badge item in Mia's own database.
  insertFeedItem(db(MIA_DB), {
    id: "feed-a",
    type: "badge",
    entities: [MIA],
    users: [MIA],
    meta: { badge: "kurtlu" },
  });
  // An item that belongs to Nils only, which Mia sees once she follows him.
  insertFeedItem(db(NILS_DB), {
    id: "feed-d",
    type: "following",
    entities: [NILS],
    users: [NILS],
    meta: { followerId: NILS },
  });
});

describe("GET /feed/list", () => {
  it("answers the items of the caller's entities, newest first", async () => {
    const answer = await app.call("GET", "/feed/list", { userId: MIA });
    assert.equal(answer.status, 200);
    const items = answer.body as Array<Record<string, unknown>>;
    assert.deepEqual(
      items.map((item) => item.id),
      ["feed-c", "feed-a"],
      "feed-b belongs to the comment and Olga, feed-d to Nils",
    );

    const vote = items[0] as Record<string, unknown>;
    assert.equal(vote.type, "vote");
    assert.equal(vote.question, "feed-question");
    assert.equal(vote.choice, "feed-question-b");
    assert.deepEqual(vote.data, { question: "Coffee or tea?", choice: "tea" });
    assert.equal(vote.meta, undefined, "no meta on the vote item");
    assert.equal(vote.createdAt, new Date(Date.UTC(2024, 0, 1)).toISOString());
    const users = vote.users as Array<Record<string, unknown>>;
    assert.deepEqual(users, [
      {
        id: OLGA,
        name: "Olga",
        age: users[0]?.age,
        // Olga's image is not flagged safe for another viewer; the Go model
        // omits an empty profileImage.
      },
    ]);
    assert.equal(users[0]?.profileImage, undefined);

    const badge = items[1] as Record<string, unknown>;
    assert.equal(badge.type, "badge");
    assert.deepEqual(badge.meta, { badge: "kurtlu" });
    assert.equal(badge.data, undefined, "no question or comment to resolve");
  });

  it("adds the items of a followed user", async () => {
    const followed = await app.call("POST", "/following/follow", {
      userId: MIA,
      body: { type: "user", parent: NILS },
    });
    assert.equal(followed.status, 204);

    const answer = await app.call("GET", "/feed/list", { userId: MIA });
    const items = answer.body as Array<Record<string, unknown>>;
    assert.deepEqual(
      items.map((item) => item.id),
      ["feed-d", "feed-c", "feed-a"],
    );

    const comment = items.find((item) => item.id === "feed-b");
    assert.equal(comment, undefined, "feed-b lists the question and Olga, not Mia");

    const following = items[0] as Record<string, unknown>;
    assert.deepEqual(following.meta, { followerId: NILS });
    const users = following.users as Array<Record<string, unknown>>;
    assert.equal(users[0]?.id, NILS);
    // Nils' image is flagged safe and Mia is somebody else.
    assert.equal(users[0]?.profileImage, "https://cdn.example.com/user/nils/1.jpg");
  });

  it("resolves a comment item to the comment text", async () => {
    const followed = await app.call("POST", "/following/follow", {
      userId: MIA,
      body: { type: "question", parent: "feed-question" },
    });
    assert.equal(followed.status, 204);

    const answer = await app.call("GET", "/feed/list", { userId: MIA });
    const items = answer.body as Array<Record<string, unknown>>;
    const comment = items.find((item) => item.id === "feed-b");
    assert.ok(comment !== undefined, "the question's items reach a follower of the question");
    assert.equal(comment.question, "feed-question");
    assert.equal(comment.comment, "feed-comment");
    assert.deepEqual(comment.data, { question: "Coffee or tea?", comment: "tea, obviously" });
  });

  it("pages with the before and after cursors", async () => {
    const all = (await app.call("GET", "/feed/list", { userId: MIA })).body as Array<{ id: string }>;
    assert.deepEqual(
      all.map((item) => item.id),
      ["feed-d", "feed-c", "feed-b", "feed-a"],
    );

    const older = await app.call("GET", "/feed/list?before=feed-c", { userId: MIA });
    assert.deepEqual(
      (older.body as Array<{ id: string }>).map((item) => item.id),
      ["feed-b", "feed-a"],
    );

    const newer = await app.call("GET", "/feed/list?after=feed-b", { userId: MIA });
    assert.deepEqual(
      (newer.body as Array<{ id: string }>).map((item) => item.id),
      ["feed-c", "feed-d"],
      "`after` walks forwards",
    );
  });

  it("answers null for a user without a feed", async () => {
    const answer = await app.call("GET", "/feed/list", { userId: PETE });
    assert.equal(answer.status, 200);
    assert.equal(answer.body, null);
  });
});

describe("GET /feed/count", () => {
  it("requires the after parameter", async () => {
    const answer = await app.call("GET", "/feed/count", { userId: MIA });
    assert.equal(answer.status, 400);
    assert.equal(errorCodeOf(answer), "BAD_REQUEST");
    assert.equal((answer.body as { message: string }).message, "after parameter is required");
  });

  it("counts the items newer than the cursor", async () => {
    const all = (await app.call("GET", "/feed/count?after=feed-a", { userId: MIA })).body as { count: number };
    assert.equal(all.count, 3, "feed-d, feed-c and feed-b are newer than feed-a");

    const none = (await app.call("GET", "/feed/count?after=feed-d", { userId: MIA })).body as { count: number };
    assert.equal(none.count, 0);

    const everything = (await app.call("GET", "/feed/count?after=", { userId: MIA }));
    assert.equal(everything.status, 400, "the Go handler required a non-empty after");
  });

  it("counts per user, with the same entities as the list", async () => {
    const nils = (await app.call("GET", "/feed/count?after=0", { userId: NILS })).body as { count: number };
    assert.equal(nils.count, 1, "only feed-d lists Nils");
    const olga = (await app.call("GET", "/feed/count?after=0", { userId: OLGA })).body as { count: number };
    assert.equal(olga.count, 2, "feed-c and feed-b belong to Olga");
    const pete = (await app.call("GET", "/feed/count?after=0", { userId: PETE })).body as { count: number };
    assert.equal(pete.count, 0);
  });
});

describe("feed route table", () => {
  it("serves the two endpoints cmd/api/main.go registered", () => {
    const router = new Router();
    registerFeeds(router);
    assert.deepEqual(
      router
        .routes()
        .map((route) => `${route.method} ${route.pattern}`)
        .sort(),
      ["GET /feed/count", "GET /feed/list"],
    );
  });
});
