/**
 * The following, blocked-user, badge and device routes: src/routes/followings.ts,
 * src/routes/blocked-users.ts, src/routes/badges.ts, src/routes/devices.ts and the
 * data modules behind them, ported from cmd/api/handler/{following,blocked_user,
 * badge,device}/*.go.
 *
 * All users share one data database (DATA_DB). Each row belongs to its user
 * through an owner column (`user_id`), so the tests filter the shared tables by
 * owner. The unique indexes of 0001_data.sql are enforced by SQLite, so a second
 * follow or block of the same pair is refused by the database itself.
 *
 * Run with `node --test test/social-lists.test.ts`.
 */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import type { Env } from "../src/core.ts";
import { Router } from "../src/http.ts";
import { registerBadges } from "../src/routes/badges.ts";
import { registerBlockedUsers } from "../src/routes/blocked-users.ts";
import { registerDevices } from "../src/routes/devices.ts";
import { registerFollowings } from "../src/routes/followings.ts";
import { isBlocked } from "../src/data/blocked-users.ts";
import { insertQuestion, insertUser } from "./vote-fixtures.ts";
import { installFetch, World } from "./fake-d1.ts";
import { errorCodeOf, TestRouter } from "./harness.ts";

const world = new World();
const env: Env = world.env();
const app = new TestRouter(env);
registerFollowings(app.router);
registerBlockedUsers(app.router);
registerBadges(app.router);
registerDevices(app.router);
const restore = installFetch(world);
after(() => restore());

const FAY = "fay-following";
const GUS = "gus-following";
const HAL = "hal-blocking";
const IVY = "ivy-blocked";
const JAX = "jax-badge";
const KAI = "kai-badge";
const LEN = "len-device";

/** The rows of a table whose owner column (`user_id`, ...) is the user. */
function ownedBy(table: string, column: string, userId: string) {
  return world.rows(table).filter((row) => row[column] === userId);
}

before(async () => {
  insertUser(world, { id: FAY, name: "Fay" });
  insertUser(world, {
    id: GUS,
    name: "Gus",
    birthdate: Date.UTC(1990, 6, 15),
    profileImage: "user/gus/1.jpg",
    isProfileImageSafe: true,
  });
  insertUser(world, { id: HAL, name: "Hal" });
  insertUser(world, {
    id: IVY,
    name: "Ivy",
    birthdate: Date.UTC(2000, 0, 1),
    profileImage: "user/ivy/1.jpg",
    isProfileImageSafe: false,
  });
  insertUser(world, { id: JAX, name: "Jax" });
  insertUser(world, { id: KAI, name: "Kai" });
  insertUser(world, { id: LEN, name: "Len" });
});

describe("following routes", () => {
  it("follows a user and answers 204 without a body", async () => {
    const answer = await app.call("POST", "/following/follow", {
      userId: FAY,
      body: { type: "user", parent: GUS },
    });
    assert.equal(answer.status, 204);
    assert.equal(answer.text, "");

    const rows = ownedBy("followings", "user_id", FAY);
    assert.equal(rows.length, 1);
    assert.equal(rows[0]?.user_id, FAY);
    assert.equal(rows[0]?.parent_id, GUS);
    assert.equal(rows[0]?.type, "user");
  });

  it("answers 500 FAILED_TO_FOLLOW when the pair is already followed", async () => {
    // The unique index on (user, type, parent) refuses the second row.
    const answer = await app.call("POST", "/following/follow", {
      userId: FAY,
      body: { type: "user", parent: GUS },
    });
    assert.equal(answer.status, 500);
    assert.equal(errorCodeOf(answer), "FAILED_TO_FOLLOW");
    assert.equal((answer.body as { message: string }).message, "failed to follow");
    assert.equal(ownedBy("followings", "user_id", FAY).length, 1);
  });

  it("lists the followed users with their public projection", async () => {
    const answer = await app.call("GET", "/following/user/list", { userId: FAY });
    assert.equal(answer.status, 200);
    const followed = answer.body as Array<Record<string, unknown>>;
    assert.equal(followed.length, 1);
    assert.equal(followed[0]?.userId, GUS);
    assert.equal(followed[0]?.name, "Gus");
    assert.equal(followed[0]?.profileImage, "https://cdn.example.com/user/gus/1.jpg");
    assert.equal(typeof followed[0]?.age, "number");
    assert.equal(typeof followed[0]?.id, "string");
  });

  it("follows and lists a question", async () => {
    insertQuestion(world, {
      id: "following-question",
      createdBy: GUS,
      text: "Which one?",
      choices: [{ id: "following-question-a", text: "this" }],
    });

    const followed = await app.call("POST", "/following/follow", {
      userId: FAY,
      body: { type: "question", parent: "following-question" },
    });
    assert.equal(followed.status, 204);

    const answer = await app.call("GET", "/following/question/list", { userId: FAY });
    assert.equal(answer.status, 200);
    const questions = answer.body as Array<Record<string, unknown>>;
    assert.equal(questions.length, 1);
    assert.equal(questions[0]?.questionId, "following-question");
    assert.equal(questions[0]?.text, "Which one?");
    assert.equal(typeof questions[0]?.id, "string");

    // The user list only carries the user followings.
    const users = (await app.call("GET", "/following/user/list", { userId: FAY })).body as unknown[];
    assert.equal(users.length, 1);
  });

  it("answers 400 INVALID_REQUEST_PARAM for an unknown type", async () => {
    const answer = await app.call("GET", "/following/topic/list", { userId: FAY });
    assert.equal(answer.status, 400);
    assert.equal(errorCodeOf(answer), "INVALID_REQUEST_PARAM");
    assert.equal((answer.body as { message: string }).message, "invalid type");
  });

  it("answers null for a user who follows nothing", async () => {
    const answer = await app.call("GET", "/following/user/list", { userId: HAL });
    assert.equal(answer.status, 200);
    assert.equal(answer.body, null);
  });

  it("unfollows by parent, ignoring the type", async () => {
    const answer = await app.call("POST", "/following/unfollow", {
      userId: FAY,
      body: { type: "question", parent: GUS },
    });
    assert.equal(answer.status, 204);
    const rows = ownedBy("followings", "user_id", FAY);
    assert.equal(rows.length, 1, "only the user following is gone");
    assert.equal(rows[0]?.type, "question");
  });
});

describe("blocked-user routes", () => {
  it("blocks a user and answers 200 without a body", async () => {
    const answer = await app.call("POST", "/user/block", { userId: HAL, body: { blockedUserId: IVY } });
    assert.equal(answer.status, 200);
    assert.equal(answer.text, "");

    const rows = ownedBy("blocked_users", "user_id", HAL);
    assert.equal(rows.length, 1);
    assert.equal(rows[0]?.user_id, HAL);
    assert.equal(rows[0]?.blocked_user_id, IVY);
  });

  it("answers 500 'user may be blocked before' when the pair is already blocked", async () => {
    // The unique index on (user_id, blocked_user_id) refuses the second row.
    const answer = await app.call("POST", "/user/block", { userId: HAL, body: { blockedUserId: IVY } });
    assert.equal(answer.status, 500);
    assert.equal(errorCodeOf(answer), "INTERNAL_SERVER_ERROR");
    assert.equal((answer.body as { message: string }).message, "user may be blocked before");
    assert.equal(ownedBy("blocked_users", "user_id", HAL).length, 1);
  });

  it("exposes isBlocked for the chat routes", async () => {
    assert.equal(await isBlocked(env, HAL, IVY), true);
    assert.equal(await isBlocked(env, IVY, HAL), false);
  });

  it("lists the blocked users with the moderated profile image", async () => {
    const answer = await app.call("GET", "/user/blocked_users", { userId: HAL });
    assert.equal(answer.status, 200);
    const blocked = answer.body as Array<Record<string, unknown>>;
    assert.ok(blocked.length >= 1);
    const ivy = blocked.find((row) => row.blockedUserId === IVY);
    assert.ok(ivy !== undefined);
    assert.equal(ivy.name, "Ivy");
    assert.equal(ivy.profileImage, "", "Ivy's image is not flagged safe");
    assert.equal(typeof ivy.age, "number");
    assert.equal(typeof ivy.id, "string");
  });

  it("walks the list with the before and after cursors", async () => {
    for (const target of [FAY, GUS, JAX]) {
      const seeded = await app.call("POST", "/user/block", { userId: HAL, body: { blockedUserId: target } });
      assert.equal(seeded.status, 200);
    }
    const all = (await app.call("GET", "/user/blocked_users", { userId: HAL })).body as Array<{ id: string }>;
    assert.equal(all.length, 4);

    // The Go pipeline filtered `_id` and sorted by `createdAt`; ksuids are only
    // time ordered per second, so the cursor is exercised on the id order.
    const ids = all.map((row) => row.id).sort();
    const cursor = String(ids[1]);
    const older = (await app.call("GET", `/user/blocked_users?before=${cursor}`, { userId: HAL })).body as Array<{
      id: string;
    }>;
    assert.deepEqual(
      older.map((row) => row.id),
      [ids[0]],
    );

    const newer = (await app.call("GET", `/user/blocked_users?after=${cursor}`, { userId: HAL })).body as Array<{
      id: string;
    }>;
    // `after` walks forwards: the rows are the newer ones, in `createdAt` order
    // (the Go pipeline sorted by `createdAt`, so the id order is not asserted).
    assert.deepEqual(
      newer.map((row) => row.id).sort(),
      [ids[2], ids[3]].sort(),
    );

    // `after` wins over `before`, like the Go handler.
    const both = await app.call("GET", `/user/blocked_users?before=${ids[3]}&after=${cursor}`, { userId: HAL });
    assert.equal((both.body as unknown[]).length, 2);
  });

  it("unblocks and answers null for an empty list", async () => {
    for (const target of [IVY, FAY, GUS, JAX]) {
      const answer = await app.call("POST", "/user/unblock", { userId: HAL, body: { blockedUserId: target } });
      assert.equal(answer.status, 200);
    }
    assert.equal(ownedBy("blocked_users", "user_id", HAL).length, 0);
    const answer = await app.call("GET", "/user/blocked_users", { userId: HAL });
    assert.equal(answer.status, 200);
    assert.equal(answer.body, null);
  });
});

describe("badge route", () => {
  before(() => {
    world.insert("badges", {
      id: "badge-1",
      user_id: JAX,
      badge: "kurtlu",
      meta: "{}",
      created_at: Date.UTC(2024, 0, 1),
      expires_at: null,
    });
    world.insert("badges", {
      id: "badge-2",
      user_id: JAX,
      badge: "origamici",
      meta: JSON.stringify({ level: 2 }),
      created_at: Date.UTC(2024, 5, 1),
      expires_at: Date.UTC(2030, 0, 1),
    });
  });

  it("answers the model.UserBadgeResponse list of the user", async () => {
    const answer = await app.call("GET", `/badge/${JAX}`, { userId: KAI });
    assert.equal(answer.status, 200);
    assert.deepEqual(answer.body, [
      {
        badge: "origamici",
        meta: { level: 2 },
        expiresAt: new Date(Date.UTC(2030, 0, 1)).toISOString(),
      },
      { badge: "kurtlu" },
    ]);
  });

  it("answers null for a user without badges and for an unknown id", async () => {
    const withoutBadges = await app.call("GET", `/badge/${KAI}`, { userId: KAI });
    assert.equal(withoutBadges.status, 200);
    assert.equal(withoutBadges.body, null);

    const unknown = await app.call("GET", "/badge/never-registered", { userId: KAI });
    assert.equal(unknown.status, 200);
    assert.equal(unknown.body, null);
  });
});

describe("device routes", () => {
  it("registers a device and answers {}", async () => {
    const answer = await app.call("POST", "/device/register", {
      userId: LEN,
      body: { deviceToken: "token-1", device: "phone", platform: "ios" },
    });
    assert.equal(answer.status, 200);
    assert.deepEqual(answer.body, {});

    const rows = ownedBy("device_tokens", "user_id", LEN);
    assert.equal(rows.length, 1);
    assert.equal(rows[0]?.user_id, LEN);
    assert.equal(rows[0]?.token, "token-1");
    assert.equal(rows[0]?.device, "phone");
    assert.equal(rows[0]?.platform, "ios");
  });

  it("validates the two required fields", async () => {
    const noToken = await app.call("POST", "/device/register", { userId: LEN, body: { device: "phone" } });
    assert.equal(noToken.status, 400);
    assert.equal(errorCodeOf(noToken), "BAD_REQUEST");
    assert.equal((noToken.body as { message: string }).message, "Device token is required");

    const noDevice = await app.call("POST", "/device/register", {
      userId: LEN,
      body: { deviceToken: "token-2" },
    });
    assert.equal(noDevice.status, 400);
    assert.equal((noDevice.body as { message: string }).message, "Device is required");
  });

  it("upserts the same token instead of adding a row", async () => {
    const answer = await app.call("POST", "/device/register", {
      userId: LEN,
      body: { deviceToken: "token-1", device: "tablet", platform: "android" },
    });
    assert.equal(answer.status, 200);
    const rows = ownedBy("device_tokens", "user_id", LEN);
    assert.equal(rows.length, 1);
    assert.equal(rows[0]?.device, "tablet");
    assert.equal(rows[0]?.platform, "android");
  });

  it("replaces the token of a known device", async () => {
    const answer = await app.call("POST", "/device/register", {
      userId: LEN,
      body: { deviceToken: "token-3", device: "tablet", platform: "android" },
    });
    assert.equal(answer.status, 200);
    const rows = ownedBy("device_tokens", "user_id", LEN);
    assert.equal(rows.length, 1);
    assert.equal(rows[0]?.token, "token-3");
  });

  it("lists the caller's devices with the Go JSON tags", async () => {
    await app.call("POST", "/device/register", {
      userId: LEN,
      body: { deviceToken: "token-4", device: "laptop", platform: "web" },
    });
    const answer = await app.call("GET", "/device/list", { userId: LEN });
    assert.equal(answer.status, 200);
    const devices = answer.body as Array<Record<string, unknown>>;
    assert.equal(devices.length, 2);
    for (const device of devices) {
      assert.deepEqual(Object.keys(device).sort(), ["device", "id", "platform", "token", "user"]);
      assert.equal(device.user, LEN);
    }
    assert.deepEqual(
      devices.map((device) => device.token).sort(),
      ["token-3", "token-4"],
    );
  });

  it("answers null for a user without devices", async () => {
    const answer = await app.call("GET", "/device/list", { userId: KAI });
    assert.equal(answer.status, 200);
    assert.equal(answer.body, null);
  });

  it("unregisters one device and validates the body", async () => {
    const missing = await app.call("POST", "/device/unregister", { userId: LEN, body: {} });
    assert.equal(missing.status, 400);
    assert.equal((missing.body as { message: string }).message, "Device is required");

    const answer = await app.call("POST", "/device/unregister", { userId: LEN, body: { device: "tablet" } });
    assert.equal(answer.status, 200);
    assert.deepEqual(answer.body, {});
    assert.equal(ownedBy("device_tokens", "user_id", LEN).length, 1);

    // A device that was never registered is not an error.
    const again = await app.call("POST", "/device/unregister", { userId: LEN, body: { device: "tablet" } });
    assert.equal(again.status, 200);
  });

  it("serves the endpoints cmd/api/main.go registered", () => {
    const router = new Router();
    registerFollowings(router);
    registerBlockedUsers(router);
    registerBadges(router);
    registerDevices(router);
    const routes = router
      .routes()
      .map((route) => `${route.method} ${route.pattern}`)
      .sort();
    assert.deepEqual(
      routes,
      [
        "POST /following/follow",
        "POST /following/unfollow",
        "GET /following/{type}/list",
        "POST /user/block",
        "POST /user/unblock",
        "GET /user/blocked_users",
        "GET /badge/{userID}",
        "GET /device/list",
        "POST /device/register",
        "POST /device/unregister",
      ].sort(),
    );
  });
});
