/**
 * The following, blocked-user, badge and device routes: src/routes/followings.ts,
 * src/routes/blocked-users.ts, src/routes/badges.ts, src/routes/devices.ts and the
 * data modules behind them, ported from cmd/api/handler/{following,blocked_user,
 * badge,device}/*.go.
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
import { insertQuestion, insertUser, tenantDatabase } from "./vote-fixtures.ts";
import { installFetch, World, type Row } from "./fake-d1.ts";
import { errorCodeOf, TestRouter } from "./harness.ts";

/** Remove a tenant's D1 database from the fake account, keeping the registry row. */
function dropDatabase(databaseId: string): void {
  const index = world.databases.findIndex((candidate) => candidate.id === databaseId);
  if (index >= 0) {
    world.databases.splice(index, 1);
  }
}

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

let fayDb = "";
let gusDb = "";
let halDb = "";
let ivyDb = "";
let jaxDb = "";
let kaiDb = "";
let lenDb = "";

before(async () => {
  fayDb = await tenantDatabase(env, FAY);
  gusDb = await tenantDatabase(env, GUS);
  halDb = await tenantDatabase(env, HAL);
  ivyDb = await tenantDatabase(env, IVY);
  jaxDb = await tenantDatabase(env, JAX);
  kaiDb = await tenantDatabase(env, KAI);
  lenDb = await tenantDatabase(env, LEN);

  insertUser(world, fayDb, { id: FAY, name: "Fay" });
  insertUser(world, gusDb, {
    id: GUS,
    name: "Gus",
    birthdate: Date.UTC(1990, 6, 15),
    profileImage: "user/gus/1.jpg",
    isProfileImageSafe: true,
  });
  insertUser(world, halDb, { id: HAL, name: "Hal" });
  insertUser(world, ivyDb, {
    id: IVY,
    name: "Ivy",
    birthdate: Date.UTC(2000, 0, 1),
    profileImage: "user/ivy/1.jpg",
    isProfileImageSafe: false,
  });
  insertUser(world, jaxDb, { id: JAX, name: "Jax" });
  insertUser(world, kaiDb, { id: KAI, name: "Kai" });
  insertUser(world, lenDb, { id: LEN, name: "Len" });
});

describe("following routes", () => {
  it("follows a user and answers 204 without a body", async () => {
    const answer = await app.call("POST", "/following/follow", {
      userId: FAY,
      body: { type: "user", parent: GUS },
    });
    assert.equal(answer.status, 204);
    assert.equal(answer.text, "");

    const rows = world.rows(fayDb, "followings");
    assert.equal(rows.length, 1);
    assert.equal(rows[0]?.user_id, FAY);
    assert.equal(rows[0]?.parent_id, GUS);
    assert.equal(rows[0]?.type, "user");
  });

  it("answers 500 FAILED_TO_FOLLOW when the row cannot be written", async () => {
    // A database the account no longer has: the tenant is registered but its D1
    // database is gone, which is the only way to make the insert fail here (the
    // unique index on (user, type, parent) is not enforced by test/fake-d1.ts).
    const gone = "gone-following";
    const goneDb = await tenantDatabase(env, gone);
    insertUser(world, goneDb, { id: gone, name: "Gone" });
    dropDatabase(goneDb);

    const answer = await app.call("POST", "/following/follow", {
      userId: gone,
      body: { type: "user", parent: GUS },
    });
    assert.equal(answer.status, 500);
    assert.equal(errorCodeOf(answer), "FAILED_TO_FOLLOW");
    assert.equal((answer.body as { message: string }).message, "failed to follow");

    const unfollowed = await app.call("POST", "/following/unfollow", {
      userId: gone,
      body: { parent: GUS },
    });
    assert.equal(unfollowed.status, 500);
    assert.equal(errorCodeOf(unfollowed), "FAILED_TO_UNFOLLOW");
    assert.equal((unfollowed.body as { message: string }).message, "failed to unfollow");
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
    insertQuestion(world, gusDb, {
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
    assert.equal(world.rows(fayDb, "followings").length, 1, "only the user following is gone");
    assert.equal(world.rows(fayDb, "followings")[0]?.type, "question");
  });
});

describe("blocked-user routes", () => {
  it("blocks a user and answers 200 without a body", async () => {
    const answer = await app.call("POST", "/user/block", { userId: HAL, body: { blockedUserId: IVY } });
    assert.equal(answer.status, 200);
    assert.equal(answer.text, "");

    const rows = world.rows(halDb, "blocked_users");
    assert.equal(rows.length, 1);
    assert.equal(rows[0]?.user_id, HAL);
    assert.equal(rows[0]?.blocked_user_id, IVY);
  });

  it("answers 500 'user may be blocked before' when the row cannot be written", async () => {
    // A second block is refused by the unique index on (user_id, blocked_user_id),
    // which test/fake-d1.ts does not enforce; a missing database fails the same
    // insert and exercises the handler's fixed 500 message.
    const gone = "gone-blocking";
    const goneDb = await tenantDatabase(env, gone);
    insertUser(world, goneDb, { id: gone, name: "Gone" });
    dropDatabase(goneDb);

    const answer = await app.call("POST", "/user/block", { userId: gone, body: { blockedUserId: IVY } });
    assert.equal(answer.status, 500);
    assert.equal(errorCodeOf(answer), "INTERNAL_SERVER_ERROR");
    assert.equal((answer.body as { message: string }).message, "user may be blocked before");

    const unblocked = await app.call("POST", "/user/unblock", { userId: gone, body: { blockedUserId: IVY } });
    assert.equal(unblocked.status, 500);
    assert.equal(errorCodeOf(unblocked), "INTERNAL_SERVER_ERROR");
  });

  it("exposes isBlocked for the chat routes", async () => {
    assert.equal(await isBlocked(env, halDb, HAL, IVY), true);
    assert.equal(await isBlocked(env, halDb, IVY, HAL), false);
    assert.equal(await isBlocked(env, ivyDb, IVY, HAL), false);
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
    assert.equal(world.rows(halDb, "blocked_users").length, 0);
    const answer = await app.call("GET", "/user/blocked_users", { userId: HAL });
    assert.equal(answer.status, 200);
    assert.equal(answer.body, null);
  });
});

describe("badge route", () => {
  before(() => {
    const rows = world.rows(jaxDb, "badges");
    rows.push({
      id: "badge-1",
      user_id: JAX,
      badge: "kurtlu",
      meta: "{}",
      created_at: Date.UTC(2024, 0, 1),
      expires_at: null,
    } satisfies Row);
    rows.push({
      id: "badge-2",
      user_id: JAX,
      badge: "origamici",
      meta: JSON.stringify({ level: 2 }),
      created_at: Date.UTC(2024, 5, 1),
      expires_at: Date.UTC(2030, 0, 1),
    } satisfies Row);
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

    const rows = world.rows(lenDb, "device_tokens");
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
    const rows = world.rows(lenDb, "device_tokens");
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
    const rows = world.rows(lenDb, "device_tokens");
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
    assert.equal(world.rows(lenDb, "device_tokens").length, 1);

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
