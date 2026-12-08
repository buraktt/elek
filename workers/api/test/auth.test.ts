/**
 * The public routes of src/routes/auth.ts: the Google and Apple logins (first
 * login, merge by email) and the refresh token, against the real data modules and
 * the in-memory D1 of test/fake-d1.ts. There is no email/password login.
 *
 * Run with `node --test test/auth.test.ts` (Node strips the types itself).
 */
import assert from "node:assert/strict";
import { after, beforeEach, describe, it } from "node:test";
import { verifyAccessToken } from "../src/auth.ts";
import { bytesToBase64Url } from "../src/core.ts";
import { isRefreshTokenExpired } from "../src/data/refresh-tokens.ts";
import { registerAuth } from "../src/routes/auth.ts";
import type { Env } from "../src/core.ts";
import { generateJwtKeys, installFetch, World, type Row } from "./fake-d1.ts";
import { errorCodeOf, TestRouter, type RouteAnswer } from "./harness.ts";

const world = new World();
const keys = await generateJwtKeys();
const env: Env = { ...world.env(), JWT_PRIVATE_KEY: keys.privateKey, JWT_PUBLIC_KEY: keys.publicKey };
const app = new TestRouter(env);
registerAuth(app.router);

const restore = installFetch(world);
after(() => restore());

// The key both providers "sign" ID tokens with in these tests.
const rsa = await crypto.subtle.generateKey(
  { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
  true,
  ["sign", "verify"],
);
const jwk = await crypto.subtle.exportKey("jwk", rsa.publicKey);

beforeEach(() => {
  world.fetchHandler = ({ url }) =>
    url === "https://www.googleapis.com/oauth2/v3/certs" || url === "https://appleid.apple.com/auth/keys"
      ? Response.json({ keys: [{ kid: "k1", kty: "RSA", n: jwk.n, e: jwk.e }] })
      : undefined;
});

/** The rows of a table that belong to a user, by their user_id column. */
function ownedRows(table: string, userId: string): Row[] {
  return world.rows(table).filter((row) => row.user_id === userId);
}

interface TokenOptions {
  sub: string;
  email?: string;
  emailVerified?: boolean;
  name?: string;
}

async function idToken(issuer: string, audience: string, options: TokenOptions): Promise<string> {
  const part = (value: unknown): string => bytesToBase64Url(new TextEncoder().encode(JSON.stringify(value)));
  const input = `${part({ alg: "RS256", kid: "k1" })}.${part({
    iss: issuer,
    aud: audience,
    sub: options.sub,
    exp: Math.floor(Date.now() / 1000) + 600,
    ...(options.email === undefined ? {} : { email: options.email, email_verified: options.emailVerified ?? true }),
    ...(options.name === undefined ? {} : { name: options.name }),
  })}`;
  const signature = new Uint8Array(
    await crypto.subtle.sign("RSASSA-PKCS1-v1_5", rsa.privateKey, new TextEncoder().encode(input)),
  );
  return `${input}.${bytesToBase64Url(signature)}`;
}

async function loginGoogle(options: TokenOptions): Promise<RouteAnswer> {
  const token = await idToken("https://accounts.google.com", "google-client", options);
  return app.call("POST", "/user/loginWithGoogle", { body: { idToken: token } });
}

async function loginApple(options: TokenOptions, fullName?: string): Promise<RouteAnswer> {
  const token = await idToken("https://appleid.apple.com", "apple-client", options);
  return app.call("POST", "/user/loginWithApple", {
    body: { idToken: token, authorizationCode: "code", ...(fullName === undefined ? {} : { fullName }) },
  });
}

async function userIdOf(answer: RouteAnswer): Promise<string> {
  assert.equal(answer.status, 200);
  return verifyAccessToken(env, (answer.body as { accessToken: string }).accessToken);
}

function userRow(userId: string): Row {
  const row = world.rows("users").find((candidate) => candidate.id === userId);
  assert.ok(row !== undefined, `no user row for ${userId}`);
  return row;
}

describe("removed email login", () => {
  it("has no register and no loginWithEmail route", async () => {
    for (const path of ["/user/register", "/user/loginWithEmail"]) {
      const answer = await app.call("POST", path, { body: { email: "a@example.com", password: "123456" } });
      assert.equal(answer.status, 404, path);
    }
  });
});

describe("loginWithGoogle", () => {
  it("creates the user in the register state with the provider name", async () => {
    const answer = await loginGoogle({ sub: "g-1", email: "anna@example.com", name: "Anna Example" });
    const userId = await userIdOf(answer);
    const body = answer.body as { refreshToken: string };
    assert.match(body.refreshToken, /^[0-9a-f]{64}$/);

    const user = userRow(userId);
    assert.equal(user.state, "register");
    assert.equal(user.name, "Anna Example");
    assert.equal(user.is_active, 1);
    const [identity] = ownedRows("identities", userId);
    assert.equal(identity?.provider, "google");
    assert.equal(identity?.identity, "g-1");
  });

  it("logs the same subject into the same user without a second identity", async () => {
    const first = await userIdOf(await loginGoogle({ sub: "g-2", email: "two@example.com" }));
    const second = await userIdOf(await loginGoogle({ sub: "g-2", email: "two@example.com" }));
    assert.equal(second, first);
    assert.equal(ownedRows("identities", first).length, 1);
    assert.equal(ownedRows("refresh_tokens", first).length, 2);
  });

  it("rejects a bad token", async () => {
    const answer = await app.call("POST", "/user/loginWithGoogle", { body: { idToken: "junk" } });
    assert.equal(answer.status, 401);
    assert.equal(errorCodeOf(answer), "INVALID_ID_TOKEN");
  });
});

describe("account merge by email", () => {
  it("attaches an Apple login to the Google account with the same email", async () => {
    const googleUser = await userIdOf(await loginGoogle({ sub: "g-3", email: "Merge@Example.com", name: "Merge" }));
    const appleUser = await userIdOf(await loginApple({ sub: "a-3", email: "merge@example.com" }, "Other Name"));

    assert.equal(appleUser, googleUser);
    assert.equal(world.rows("users").filter((row) => row.id === googleUser).length, 1);
    assert.deepEqual(
      ownedRows("identities", googleUser).map((row) => row.provider).sort(),
      ["apple", "google"],
    );
    assert.equal(userRow(googleUser).name, "Merge", "the existing profile is kept");

    // The merged identity logs in on its own afterwards.
    assert.equal(await userIdOf(await loginApple({ sub: "a-3", email: "merge@example.com" })), googleUser);
  });

  it("attaches a Google login to the Apple account with the same email", async () => {
    const appleUser = await userIdOf(await loginApple({ sub: "a-4", email: "rev@example.com" }));
    const googleUser = await userIdOf(await loginGoogle({ sub: "g-4", email: "rev@example.com" }));
    assert.equal(googleUser, appleUser);
  });

  it("attaches a social login to a legacy email identity", async () => {
    world.insert("users", {
      id: "legacy-user",
      is_active: 1,
      state: "categories",
      name: "Legacy",
      categories: "[]",
      labels: "[]",
      likes: 0,
      dislikes: 0,
      comments: 0,
      chats: "[]",
      created_at: Date.now(),
      updated_at: Date.now(),
      profile_image: "",
      is_profile_image_safe: 0,
      chat_threshold: 0,
      notify_on_publish: 0,
      notify_on_follow: 0,
      notify_on_reply: 0,
    });
    world.insert("identities", {
      id: "legacy-identity",
      provider: "email",
      identity: "legacy@example.com",
      user_id: "legacy-user",
      password: "",
      data: "{}",
      created_at: Date.now(),
      updated_at: Date.now(),
    });

    const userId = await userIdOf(await loginGoogle({ sub: "g-5", email: "legacy@example.com" }));
    assert.equal(userId, "legacy-user");
    assert.equal(userRow(userId).state, "categories", "the onboarding step is not reset");
  });

  it("does not merge on an unverified email", async () => {
    const first = await userIdOf(await loginGoogle({ sub: "g-6", email: "same@example.com" }));
    const second = await userIdOf(await loginGoogle({ sub: "g-7", email: "same@example.com", emailVerified: false }));
    assert.notEqual(second, first);
  });

  it("does not merge accounts with different emails or without one", async () => {
    const first = await userIdOf(await loginGoogle({ sub: "g-8", email: "one@example.com" }));
    const second = await userIdOf(await loginApple({ sub: "a-8", email: "two@example.com" }));
    const third = await userIdOf(await loginApple({ sub: "a-9" }));
    assert.equal(new Set([first, second, third]).size, 3);
  });
});

describe("loginWithApple", () => {
  it("creates the user in the register state with the name the app sent", async () => {
    const userId = await userIdOf(await loginApple({ sub: "a-1" }, "Bruno Apple"));
    const user = userRow(userId);
    assert.equal(user.state, "register");
    assert.equal(user.name, "Bruno Apple");
  });
});

describe("refreshAccessToken", () => {
  it("rotates the token and rejects the presented one afterwards", async () => {
    const login = await loginGoogle({ sub: "g-refresh" });
    const userId = await verifyAccessToken(env, (login.body as { accessToken: string }).accessToken);
    const first = (login.body as { refreshToken: string }).refreshToken;

    const refreshed = await app.call("POST", "/user/refreshAccessToken", { body: { refreshToken: first } });
    assert.equal(refreshed.status, 200);
    const body = refreshed.body as { accessToken: string; refreshToken: string };
    assert.equal(await verifyAccessToken(env, body.accessToken), userId);
    assert.notEqual(body.refreshToken, first);

    // Old token is gone, the new one works.
    const reused = await app.call("POST", "/user/refreshAccessToken", { body: { refreshToken: first } });
    assert.equal(reused.status, 401);
    assert.equal(errorCodeOf(reused), "INVALID_REFRESH_TOKEN");

    const second = await app.call("POST", "/user/refreshAccessToken", {
      body: { refreshToken: body.refreshToken },
    });
    assert.equal(second.status, 200);

    // One login created one token; each rotation replaces it.
    assert.equal(ownedRows("refresh_tokens", userId).length, 1);
  });

  it("rejects an unknown or empty token with INVALID_REFRESH_TOKEN", async () => {
    for (const body of [{ refreshToken: "deadbeef" }, { refreshToken: "" }, {}]) {
      const answer = await app.call("POST", "/user/refreshAccessToken", { body });
      assert.equal(answer.status, 401);
      assert.equal(errorCodeOf(answer), "INVALID_REFRESH_TOKEN");
    }
  });

  it("expires tokens after the 30 day lifetime", () => {
    const now = Date.now();
    assert.equal(isRefreshTokenExpired({ id: "x", user: "u", userAgent: "", createdAt: new Date(now).toISOString() }, now), false);
    assert.equal(
      isRefreshTokenExpired(
        { id: "x", user: "u", userAgent: "", createdAt: new Date(now - 31 * 86_400_000).toISOString() },
        now,
      ),
      true,
    );
  });
});
