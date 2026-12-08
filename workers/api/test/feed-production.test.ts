/**
 * The feed producers: votes, comments and followings write `feed_items` inline,
 * and the caller sees their own activity in GET /feed/list.
 *
 * Run with `node --test test/feed-production.test.ts`.
 */
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import type { Env } from "../src/core.ts";
import { registerComments } from "../src/routes/comments.ts";
import { registerFeeds } from "../src/routes/feeds.ts";
import { registerFollowings } from "../src/routes/followings.ts";
import { registerVotes } from "../src/routes/votes.ts";
import { insertQuestion, insertUser } from "./vote-fixtures.ts";
import { installFetch, World } from "./fake-d1.ts";
import { TestRouter } from "./harness.ts";

const world = new World();
const env: Env = world.env();
const app = new TestRouter(env);
registerVotes(app.router);
registerComments(app.router);
registerFollowings(app.router);
registerFeeds(app.router);
const restore = installFetch(world);
after(() => restore());

const ANNA = "anna-prod";
const BEN = "ben-prod";

insertUser(world, { id: ANNA, name: "Anna" });
insertUser(world, { id: BEN, name: "Ben" });
insertQuestion(world, {
  id: "prod-question",
  createdBy: BEN,
  text: "Coffee or tea?",
  choices: [
    { id: "prod-a", text: "coffee" },
    { id: "prod-b", text: "tea" },
  ],
});

async function feedOf(userId: string): Promise<Array<Record<string, unknown>>> {
  const answer = await app.call("GET", "/feed/list", { userId });
  assert.equal(answer.status, 200);
  return (answer.body as Array<Record<string, unknown>> | null) ?? [];
}

describe("feed production", () => {
  it("is empty before any activity", async () => {
    assert.deepEqual(await feedOf(ANNA), []);
  });

  it("shows an answer, a comment and a follow in the actor's own feed", async () => {
    const vote = await app.call("POST", "/vote/saveVote", {
      userId: ANNA,
      body: { questionId: "prod-question", choiceId: "prod-b" },
    });
    assert.equal(vote.status, 200);
    // The same choice again is not new activity.
    await app.call("POST", "/vote/saveVote", {
      userId: ANNA,
      body: { questionId: "prod-question", choiceId: "prod-b" },
    });

    const comment = await app.call("POST", "/comment/create", {
      userId: ANNA,
      body: { type: "question", parent: "prod-question", text: "tea, obviously" },
    });
    assert.equal(comment.status, 201);

    const follow = await app.call("POST", "/following/follow", {
      userId: ANNA,
      body: { type: "user", parent: BEN },
    });
    assert.equal(follow.status, 204);

    // Ids are ksuids (one-second resolution), so items made in the same second
    // have no fixed order; look them up by type.
    const items = await feedOf(ANNA);
    assert.deepEqual(items.map((item) => item.type).sort(), ["comment", "following", "vote"]);
    const byType = (type: string) => items.find((item) => item.type === type);
    assert.deepEqual(byType("vote")?.data, { question: "Coffee or tea?", choice: "tea" });
    assert.deepEqual(byType("comment")?.data, { question: "Coffee or tea?", comment: "tea, obviously" });
    assert.deepEqual(byType("following")?.meta, { followerId: ANNA });
  });

  it("shows a follow to the followed user, and a skip is not activity", async () => {
    await app.call("POST", "/vote/saveVote", {
      userId: BEN,
      body: { questionId: "prod-question", choiceId: "" },
    });
    // Ben sees what concerns him (Anna following him), and no skip item.
    const items = await feedOf(BEN);
    assert.equal(items.length, 1);
    assert.equal(items[0]?.type, "following");
  });
});
