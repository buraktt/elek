/**
 * Registration, the three logins and the refresh token: the public routes of
 * src/routes/auth.ts against the real data modules and the in-memory D1 of
 * test/fake-d1.ts.
 *
 * Run with `node --test test/auth.test.ts` (Node strips the types itself).
 */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { verifyAccessToken } from "../src/auth.ts";
import { isRefreshTokenExpired } from "../src/data/refresh-tokens.ts";
import { registerAuth, isEmailValid } from "../src/routes/auth.ts";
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

/** The tenant database id of a registered user. */
function databaseOf(userId: string): string {
  const databaseId = world.databaseOf(userId);
  assert.ok(databaseId !== null, `no tenant database for ${userId}`);
  return databaseId;
}

function rows(table: string, databaseId: string): Row[] {
  return world.rows(databaseId, table);
}

async function register(email: string): Promise<RouteAnswer> {
  return app.call("POST", "/user/register", { body: { email } });
}

/** Register a user and return the id the access token names. */
async function registerUser(email: string): Promise<string> {
  const answer = await register(email);
  assert.equal(answer.status, 200);
  const token = (answer.body as { accessToken?: string } | undefined)?.accessToken;
  assert.ok(token !== undefined, "register must issue an access token");
  return verifyAccessToken(env, token);
}

describe("register", () => {
  it("validates the address like the Go regex", async () => {
    assert.equal(isEmailValid("anna@example.com"), true);
    assert.equal(isEmailValid("Anna@example.com"), false);
    assert.equal(isEmailValid("anna+tag@sub.example.co"), true);
    assert.equal(isEmailValid("invalid-email"), false);
    assert.equal(isEmailValid("a@b.c"), false);

    const answer = await register("invalid-email");
    assert.equal(answer.status, 400);
    assert.equal(errorCodeOf(answer), "INVALID_EMAIL");
  });

  it("provisions the tenant database, the user row and the email identity", async () => {
    const answer = await register("anna@example.com");
    assert.equal(answer.status, 200);
    const body = answer.body as { accessToken: string; refreshToken: string };
    assert.match(body.accessToken, /^[^.]+\./);
    assert.match(body.refreshToken, /^[0-9a-f]{64}$/);

    const userId = await verifyAccessToken(env, body.accessToken);
    const databaseId = databaseOf(userId);

    const [user] = rows("users", databaseId);
    assert.equal(user?.id, userId);
    assert.equal(user?.state, "register");
    assert.equal(user?.is_active, 1);

    const [identity] = rows("identities", databaseId);
    assert.equal(identity?.provider, "email");
    assert.equal(identity?.identity, "anna@example.com");
    assert.equal(identity?.user_id, userId);
    assert.match(String(identity?.password), /^pbkdf2-sha256\$/);

    const tokens = rows("refresh_tokens", databaseId);
    assert.equal(tokens.length, 1);
    assert.match(String(tokens[0]?.id), /^[0-9a-f]{64}$/);
    assert.equal(tokens[0]?.user_id, userId);
  });

  it("answers an empty 200 when the address already has an identity", async () => {
    const userId = await registerUser("twice@example.com");
    const databaseId = databaseOf(userId);
    const before = rows("users", databaseId).length + rows("identities", databaseId).length;

    const again = await register("twice@example.com");
    assert.equal(again.status, 200);
    assert.equal(again.text, "");

    const afterCount = rows("users", databaseId).length + rows("identities", databaseId).length;
    assert.equal(afterCount, before);
  });
});

describe("loginWithEmail", () => {
  before(async () => {
    await registerUser("login@example.com");
  });

  it("rejects a wrong password with INVALID_CREDENTIALS", async () => {
    const answer = await app.call("POST", "/user/loginWithEmail", {
      body: { email: "login@example.com", password: "nope" },
    });
    assert.equal(answer.status, 401);
    assert.equal(errorCodeOf(answer), "INVALID_CREDENTIALS");
  });

  it("rejects an unknown address with the same 401", async () => {
    const answer = await app.call("POST", "/user/loginWithEmail", {
      body: { email: "missing@example.com", password: "123456" },
    });
    assert.equal(answer.status, 401);
    assert.equal(errorCodeOf(answer), "INVALID_CREDENTIALS");
  });

  it("accepts the default registration password and issues both tokens", async () => {
    const answer = await app.call("POST", "/user/loginWithEmail", {
      body: { email: "login@example.com", password: "123456" },
    });
    assert.equal(answer.status, 200);
    const body = answer.body as { accessToken: string; refreshToken: string };
    const userId = await verifyAccessToken(env, body.accessToken);
    assert.match(body.refreshToken, /^[0-9a-f]{64}$/);
    assert.equal(rows("refresh_tokens", databaseOf(userId)).length, 2);
  });
});

describe("refreshAccessToken", () => {
  it("rotates the token and rejects the presented one afterwards", async () => {
    const userId = await registerUser("refresh@example.com");
    const databaseId = databaseOf(userId);

    const login = await app.call("POST", "/user/loginWithEmail", {
      body: { email: "refresh@example.com", password: "123456" },
    });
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

    // Two logins (register, login) created two tokens; each rotation replaces one.
    assert.equal(rows("refresh_tokens", databaseId).length, 2);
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
