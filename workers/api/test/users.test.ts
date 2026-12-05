/**
 * The protected user account routes of src/routes/users.ts, including the pure
 * shaping/validation helpers. Runs against test/fake-d1.ts (real SQL, real
 * handlers), so a break in a column name or in the JSON shape fails here.
 *
 * Run with `node --test test/users.test.ts`.
 */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { verifyAccessToken } from "../src/auth.ts";
import type { Env } from "../src/core.ts";
import {
  communicationSettingsResponse,
  meResponse,
  onboardingResponse,
  parseBirthdate,
  parseSimilarLimit,
  profileImageKey,
  registerUsers,
  similarityPercentage,
  userResponse,
  yearsSince,
} from "../src/routes/users.ts";
import { registerAuth } from "../src/routes/auth.ts";
import type { User } from "../src/rows.ts";
import { generateJwtKeys, installFetch, World, type Row } from "./fake-d1.ts";
import { insertQuestion } from "./vote-fixtures.ts";
import { errorCodeOf, TestRouter } from "./harness.ts";

const world = new World();
const keys = await generateJwtKeys();
const env: Env = { ...world.env(), JWT_PRIVATE_KEY: keys.privateKey, JWT_PUBLIC_KEY: keys.publicKey };
const app = new TestRouter(env);
registerAuth(app.router);
registerUsers(app.router);

const restore = installFetch(world);
after(() => restore());

let anna = ""; // the caller of most tests
let bruno = ""; // somebody else

/** The rows of a table that belong to a user, by their user_id column. */
function ownedRows(table: string, userId: string): Row[] {
  return world.rows(table).filter((row) => row.user_id === userId);
}

async function registerUser(email: string): Promise<string> {
  const answer = await app.call("POST", "/user/register", { body: { email } });
  assert.equal(answer.status, 200);
  return verifyAccessToken(env, (answer.body as { accessToken: string }).accessToken);
}

function userOf(userId: string): Row {
  const [row] = world.rows("users").filter((candidate) => candidate.id === userId);
  assert.ok(row !== undefined, `no user row for ${userId}`);
  return row;
}

before(async () => {
  anna = await registerUser("anna@users.test");
  bruno = await registerUser("bruno@users.test");
});

const sampleUser: User = {
  id: "user-1",
  isActive: true,
  state: "categories",
  name: "Anna",
  birthdate: "1990-05-04T00:00:00.000Z",
  categories: ["music", "sport"],
  likes: 1,
  dislikes: 2,
  comments: 3,
  chats: [],
  profileImage: "user/user-1/image-1.jpg",
  isProfileImageSafe: true,
  chatThreshold: 40,
  notifyOnPublish: true,
  notifyOnFollow: false,
  notifyOnReply: true,
};

describe("shaping helpers", () => {
  it("meResponse keeps the Go MeResponse fields and the public image URL", () => {
    assert.deepEqual(meResponse(sampleUser, env), {
      id: "user-1",
      name: "Anna",
      birthday: "1990-05-04T00:00:00.000Z",
      categories: ["music", "sport"],
      profileImage: "https://cdn.example.com/user/user-1/image-1.jpg",
      isProfileImageSafe: true,
      chatThreshold: 40,
      notifyOnPublish: true,
      notifyOnFollow: false,
      notifyOnReply: true,
      state: "categories",
    });
  });

  it("meResponse omits birthday, profileImage and state when they are empty", () => {
    const bare: User = {
      ...sampleUser,
      birthdate: undefined,
      profileImage: undefined,
      state: undefined,
      categories: [],
    };
    const body = meResponse(bare, env);
    assert.equal(Object.hasOwn(body, "birthday"), false);
    assert.equal(Object.hasOwn(body, "profileImage"), false);
    assert.equal(Object.hasOwn(body, "state"), false);
    assert.deepEqual(body.categories, []);
  });

  it("onboardingResponse carries only the fields the Go service filled in", () => {
    assert.deepEqual(onboardingResponse(sampleUser, false), {
      id: "user-1",
      name: "Anna",
      birthday: "1990-05-04T00:00:00.000Z",
      categories: ["music", "sport"],
    });
    assert.equal(onboardingResponse(sampleUser, true).state, "categories");
  });

  it("communicationSettingsResponse keeps the stored path, not the URL", () => {
    const body = communicationSettingsResponse(sampleUser);
    assert.equal(body.profileImage, "user/user-1/image-1.jpg");
    assert.equal(body.chatThreshold, 40);
  });

  it("userResponse hides an unsafe image of somebody else", () => {
    const unsafe: User = { ...sampleUser, isProfileImageSafe: false };
    assert.deepEqual(userResponse(unsafe, "user-2", env), { id: "user-1", name: "Anna", age: env_age(unsafe) });
    assert.equal(userResponse(unsafe, "user-1", env).profileImage, "https://cdn.example.com/user/user-1/image-1.jpg");
    assert.equal(userResponse(sampleUser, "user-2", env).profileImage, "https://cdn.example.com/user/user-1/image-1.jpg");
  });

  it("profileImageKey is the Go object key", () => {
    assert.equal(profileImageKey("u1", "i1"), "user/u1/i1.jpg");
  });
});

/** The age the model computes for the sample user, kept in one place. */
function env_age(user: User): number {
  const born = new Date(user.birthdate as string);
  const now = new Date();
  let age = now.getUTCFullYear() - born.getUTCFullYear();
  if (now.getUTCMonth() < born.getUTCMonth() || (now.getUTCMonth() === born.getUTCMonth() && now.getUTCDate() < born.getUTCDate())) {
    age -= 1;
  }
  return age;
}

describe("validation helpers", () => {
  it("parseBirthdate only accepts RFC 3339 timestamps", () => {
    assert.equal(parseBirthdate("1990-05-04T00:00:00Z"), Date.parse("1990-05-04T00:00:00Z"));
    assert.equal(parseBirthdate("1990-05-04T00:00:00.500Z"), Date.parse("1990-05-04T00:00:00.500Z"));
    assert.equal(parseBirthdate("1990-05-04T00:00:00+02:00"), Date.parse("1990-05-04T00:00:00+02:00"));
    assert.equal(parseBirthdate("1990-05-04"), null);
    assert.equal(parseBirthdate("04/05/1990"), null);
    assert.equal(parseBirthdate(""), null);
    assert.equal(parseBirthdate(undefined), null);
  });

  it("yearsSince counts whole years the way the Go UpdateInfo did", () => {
    const now = new Date(Date.UTC(2024, 5, 15, 12));
    assert.equal(yearsSince(Date.UTC(2006, 5, 15), now), 18);
    assert.equal(yearsSince(Date.UTC(2006, 6, 1), now), 17);
    assert.equal(yearsSince(Date.UTC(2006, 5, 14), now), 18);
    assert.equal(yearsSince(Date.UTC(2000, 0, 1), now), 24);
  });

  it("parseSimilarLimit mirrors strconv.ParseUint with the 10 fallback", () => {
    assert.equal(parseSimilarLimit(null), 10);
    assert.equal(parseSimilarLimit(""), 10);
    assert.equal(parseSimilarLimit("abc"), 10);
    assert.equal(parseSimilarLimit("-3"), 10);
    assert.equal(parseSimilarLimit("2.5"), 10);
    assert.equal(parseSimilarLimit("0"), 0);
    assert.equal(parseSimilarLimit("25"), 25);
  });

  it("similarityPercentage is the Go mutual-choice ratio", () => {
    assert.equal(similarityPercentage([], []), 0);
    assert.equal(
      similarityPercentage(
        [
          { question: "q1", choice: "c1" },
          { question: "q2", choice: "c2" },
        ],
        [
          { question: "q1", choice: "c1" },
          { question: "q2", choice: "c9" },
          { question: "q3", choice: "c3" },
        ],
      ),
      50,
    );
    assert.equal(
      similarityPercentage([{ question: "q1", choice: "c1" }], [{ question: "q1", choice: "c1" }]),
      100,
    );
    assert.equal(similarityPercentage([{ question: "q1", choice: "c1" }], [{ question: "q2", choice: "c2" }]), 0);
  });
});

describe("GET /user/me", () => {
  it("answers the MeResponse of the caller", async () => {
    const answer = await app.call("GET", "/user/me", { userId: anna });
    assert.equal(answer.status, 200);
    const body = answer.body as Record<string, unknown>;
    assert.equal(body.id, anna);
    assert.equal(body.name, "");
    assert.deepEqual(body.categories, []);
    assert.equal(body.state, "register");
    assert.equal(body.chatThreshold, 0);
    assert.equal(body.isProfileImageSafe, false);
    assert.equal(Object.hasOwn(body, "birthday"), false);
  });

  it("404s for a caller without a user row", async () => {
    const answer = await app.call("GET", "/user/me", { userId: "unknown-user" });
    assert.equal(answer.status, 404);
  });
});

describe("onboarding steps", () => {
  it("POST /user/updateCategories stores them and moves the state", async () => {
    const answer = await app.call("POST", "/user/updateCategories", {
      userId: anna,
      body: { categories: ["music", "sport"], isOnboarding: true },
    });
    assert.equal(answer.status, 200);
    assert.deepEqual(answer.body, { id: anna, name: "", categories: ["music", "sport"] });
    assert.equal(userOf(anna).state, "communicationPreferences");
    assert.equal(userOf(anna).categories, '["music","sport"]');
  });

  it("POST /user/updateInfo rejects a bad format and a minor", async () => {
    const badFormat = await app.call("POST", "/user/updateInfo", {
      userId: anna,
      body: { name: "Anna", birthdate: "04/05/1990" },
    });
    assert.equal(badFormat.status, 400);
    assert.equal(errorCodeOf(badFormat), "INVALID_BIRTHDATE_FORMAT");

    const thisYear = new Date();
    const tooYoung = await app.call("POST", "/user/updateInfo", {
      userId: anna,
      body: { name: "Anna", birthdate: new Date(Date.UTC(thisYear.getUTCFullYear() - 10, 0, 1)).toISOString() },
    });
    assert.equal(tooYoung.status, 400);
    assert.equal(errorCodeOf(tooYoung), "USER_TOO_YOUNG");
  });

  it("POST /user/updateInfo stores name and birthdate, state -> categories", async () => {
    const answer = await app.call("POST", "/user/updateInfo", {
      userId: anna,
      body: { name: "Anna", birthdate: "1990-05-04T00:00:00Z" },
    });
    assert.equal(answer.status, 200);
    assert.deepEqual(answer.body, {
      id: anna,
      name: "Anna",
      birthday: "1990-05-04T00:00:00.000Z",
      categories: ["music", "sport"],
      state: "categories",
    });
    assert.equal(userOf(anna).state, "categories");
    assert.equal(userOf(anna).name, "Anna");
  });

  it("POST /user/updateCommunicationSettings validates the threshold and clears the state", async () => {
    const invalid = await app.call("POST", "/user/updateCommunicationSettings", {
      userId: anna,
      body: { chatThreshold: 101, notifyOnPublish: true, notifyOnFollow: true, notifyOnReply: true },
    });
    assert.equal(invalid.status, 400);
    assert.equal(errorCodeOf(invalid), "INVALID_CHAT_THRESHOLD");

    const answer = await app.call("POST", "/user/updateCommunicationSettings", {
      userId: anna,
      body: { chatThreshold: 30, notifyOnPublish: true, notifyOnFollow: false, notifyOnReply: true, isOnboarding: true },
    });
    assert.equal(answer.status, 200);
    const body = answer.body as Record<string, unknown>;
    assert.equal(body.chatThreshold, 30);
    assert.equal(body.notifyOnPublish, true);
    assert.equal(body.notifyOnFollow, false);
    assert.equal(Object.hasOwn(body, "state"), false);
    assert.equal(userOf(anna).state, null);
  });
});

describe("profile images", () => {
  let imageId = "";

  it("POST /user/uploadImage inserts the image and presigns the PUT", async () => {
    const answer = await app.call("POST", "/user/uploadImage", { userId: anna });
    assert.equal(answer.status, 200);
    const body = answer.body as { id: string; signedUrl: string };
    imageId = body.id;
    assert.match(body.id, /^[0-9A-Za-z]{27}$/);
    assert.ok(body.signedUrl.startsWith("https://s3.example.com/elek-uploads/user/"));
    assert.match(body.signedUrl, /X-Amz-Signature=/);
    assert.match(body.signedUrl, /X-Amz-Expires=900/);

    const [image] = world.rows("images").filter((row) => row.created_by === anna);
    assert.equal(image?.id, body.id);
    assert.equal(image?.created_by, anna);
    assert.equal(image?.is_uploaded, 0);
    assert.equal(image?.path, `user/${anna}/${body.id}.jpg`);
  });

  it("POST /user/finalizeUploadImage points the profile at the object", async () => {
    const answer = await app.call("POST", "/user/finalizeUploadImage", {
      userId: anna,
      body: { imageId },
    });
    assert.equal(answer.status, 200);
    assert.deepEqual(answer.body, {
      profileImage: `https://cdn.example.com/user/${anna}/${imageId}.jpg`,
      isProfileImageSafe: false,
    });
    assert.equal(userOf(anna).profile_image, `user/${anna}/${imageId}.jpg`);
    const [image] = world.rows("images").filter((row) => row.created_by === anna);
    assert.equal(image?.is_uploaded, 1);
    assert.notEqual(image?.uploaded_at, null);
  });

  it("POST /user/finalizeUploadImage 500s for an image of somebody else", async () => {
    const answer = await app.call("POST", "/user/finalizeUploadImage", {
      userId: bruno,
      body: { imageId },
    });
    assert.equal(answer.status, 500);
  });

  it("GET /user/me exposes the finished image as a URL", async () => {
    const answer = await app.call("GET", "/user/me", { userId: anna });
    const body = answer.body as Record<string, unknown>;
    assert.equal(body.profileImage, `https://cdn.example.com/user/${anna}/${imageId}.jpg`);
    assert.equal(body.isProfileImageSafe, false);
  });

  it("POST /user/removeProfileImage clears it and answers an empty 200", async () => {
    const answer = await app.call("POST", "/user/removeProfileImage", { userId: anna });
    assert.equal(answer.status, 200);
    assert.equal(answer.text, "");
    assert.equal(userOf(anna).profile_image, "");
    assert.equal(userOf(anna).is_profile_image_safe, 0);
  });
});

describe("GET /user/similar", () => {
  it("answers an empty list without a vote vector", async () => {
    const answer = await app.call("GET", "/user/similar", { userId: anna });
    assert.equal(answer.status, 200);
    assert.deepEqual(answer.body, []);
  });

  it("orders the matches by score and drops the caller", async () => {
    world.vectors.set(anna, [1, 0, 0]);
    world.vectors.set(bruno, [0.9, 0.1, 0]);
    const carla = await registerUser("carla@users.test");
    world.vectors.set(carla, [0.5, 0.5, 0]);
    const dora = await registerUser("dora@users.test");
    world.vectors.set(dora, [-1, 0, 0]); // orthogonal to the caller: below the 0.2 floor

    const answer = await app.call("GET", "/user/similar", { userId: anna });
    assert.equal(answer.status, 200);
    const body = answer.body as Array<{ id: string; name: string; age: number }>;
    assert.deepEqual(
      body.map((user) => user.id),
      [bruno, carla],
    );
    assert.equal(Object.hasOwn(body[0] as object, "profileImage"), false);

    const limited = await app.call("GET", "/user/similar?limit=1", { userId: anna });
    assert.deepEqual((limited.body as Array<{ id: string }>).map((user) => user.id), [bruno]);
  });
});

describe("GET /user/{id}", () => {
  it("answers the UserProfile of somebody else", async () => {
    const answer = await app.call("GET", `/user/${bruno}`, { userId: anna });
    assert.equal(answer.status, 200);
    assert.deepEqual(answer.body, {
      id: bruno,
      name: "",
      age: 0,
      comments: 0,
      likes: 0,
      dislikes: 0,
      votes: 0,
      isFollowing: false,
    });
  });

  it("404s for an unknown user", async () => {
    const answer = await app.call("GET", "/user/does-not-exist", { userId: anna });
    assert.equal(answer.status, 404);
    assert.equal(errorCodeOf(answer), "USER_NOT_FOUND");
  });

  it("reports the follow, the chat and the vote similarity", async () => {
    insertQuestion(world, { id: "q1", createdBy: anna, choices: [{ id: "c1", text: "a" }, { id: "c9", text: "z" }] });
    insertQuestion(world, { id: "q2", createdBy: anna, choices: [{ id: "c2", text: "b" }, { id: "c9x", text: "y" }] });
    world.insert("followings", {
      id: "f1",
      user_id: anna,
      type: "user",
      parent_id: bruno,
      created_at: Date.now(),
    });
    world.insert("chats", {
      id: "chat-1",
      participants: JSON.stringify([{ userId: anna, name: "Anna" }, { userId: bruno, name: "Bruno" }]),
      created_at: Date.now(),
      updated_at: Date.now(),
    });
    world.insert("votes", { id: "v1", user_id: anna, question_id: "q1", choice_id: "c1", created_at: Date.now() });
    world.insert("votes", { id: "v2", user_id: anna, question_id: "q2", choice_id: "c2", created_at: Date.now() });
    world.insert("votes", { id: "v3", user_id: bruno, question_id: "q1", choice_id: "c1", created_at: Date.now() });
    world.insert("votes", { id: "v4", user_id: bruno, question_id: "q2", choice_id: "c9", created_at: Date.now() });

    const answer = await app.call("GET", `/user/${bruno}`, { userId: anna });
    assert.equal(answer.status, 200);
    const body = answer.body as Record<string, unknown>;
    assert.equal(body.isFollowing, true);
    assert.equal(body.chatId, "chat-1");
    assert.equal(body.similarity, 50);
    assert.equal(body.votes, 2, "the two questions Bruno answered");
  });

  it("hides a blocked user behind the same 404", async () => {
    const carla = await registerUser("blocked@users.test");
    world.insert("blocked_users", {
      id: "blocked-1",
      user_id: anna,
      blocked_user_id: carla,
      created_at: Date.now(),
    });
    const answer = await app.call("GET", `/user/${carla}`, { userId: anna });
    assert.equal(answer.status, 404);
    assert.equal(errorCodeOf(answer), "USER_NOT_FOUND");
  });

  it("sets similarity to 100 on the caller's own profile", async () => {
    const answer = await app.call("GET", `/user/${anna}`, { userId: anna });
    assert.equal(answer.status, 200);
    assert.equal((answer.body as Record<string, unknown>).similarity, 100);
  });
});

describe("DELETE /user/deleteAccount", () => {
  it("removes the user's owned rows and keeps the other users' rows", async () => {
    const erik = await registerUser("erik@users.test");
    world.insert("followings", { id: "erik-follow", user_id: erik, type: "user", parent_id: anna, created_at: Date.now() });
    world.insert("followings", { id: "anna-follows-erik", user_id: anna, type: "user", parent_id: erik, created_at: Date.now() });
    world.insert("blocked_users", { id: "anna-blocks-erik", user_id: anna, blocked_user_id: erik, created_at: Date.now() });
    world.insert("feed_items", {
      id: "erik-feed",
      type: "badge",
      entities: "[]",
      users: JSON.stringify([erik]),
      meta: "{}",
      created_at: Date.now(),
    });
    assert.equal(ownedRows("identities", erik).length, 1);
    assert.equal(ownedRows("refresh_tokens", erik).length, 1);

    const answer = await app.call("DELETE", "/user/deleteAccount", { userId: erik });
    assert.equal(answer.status, 204);
    assert.equal(answer.text, "");

    assert.equal(world.rows("users").some((row) => row.id === erik), false);
    assert.equal(ownedRows("identities", erik).length, 0);
    assert.equal(ownedRows("refresh_tokens", erik).length, 0);
    assert.equal(ownedRows("followings", erik).length, 0);
    assert.equal(world.rows("followings").some((row) => row.parent_id === erik), false);
    assert.equal(world.rows("blocked_users").some((row) => row.blocked_user_id === erik), false);
    assert.equal(world.rows("feed_items").some((row) => row.id === "erik-feed"), false);
    assert.equal(ownedRows("identities", anna).length, 1);
    assert.equal(ownedRows("followings", anna).length, 1);
    assert.equal(world.rows("users").some((row) => row.id === bruno), true);

    const me = await app.call("GET", "/user/me", { userId: erik });
    assert.equal(me.status, 404);
  });
});
