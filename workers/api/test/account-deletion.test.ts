/**
 * Account deletion cleans up outside D1: the user's objects leave the bucket and a
 * Sign in with Apple login is revoked at Apple. Login stores the Apple refresh
 * token that makes the revocation possible.
 *
 * Run with `node --test test/account-deletion.test.ts`.
 */
import assert from "node:assert/strict";
import { after, beforeEach, describe, it } from "node:test";
import { createIdentity } from "../src/data/identities.ts";
import { createUser } from "../src/data/users.ts";
import { bytesToBase64, bytesToBase64Url } from "../src/core.ts";
import type { Env } from "../src/core.ts";
import { registerAuth } from "../src/routes/auth.ts";
import { registerUsers } from "../src/routes/users.ts";
import { generateJwtKeys, installFetch, World } from "./fake-d1.ts";
import { errorCodeOf, TestRouter } from "./harness.ts";

const world = new World();
const keys = await generateJwtKeys();

// An ES256 key like the .p8 file Apple hands out.
const ec = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const p8 = `-----BEGIN PRIVATE KEY-----\n${bytesToBase64(
  new Uint8Array(await crypto.subtle.exportKey("pkcs8", ec.privateKey)),
)}\n-----END PRIVATE KEY-----\n`;

const env: Env = {
  ...world.env(),
  JWT_PRIVATE_KEY: keys.privateKey,
  JWT_PUBLIC_KEY: keys.publicKey,
  APPLE_TEAM_ID: "TEAM123456",
  APPLE_KEY_ID: "KEY1234567",
  APPLE_PRIVATE_KEY: p8,
};
const app = new TestRouter(env);
registerAuth(app.router);
registerUsers(app.router);

const restore = installFetch(world);
after(() => restore());
beforeEach(() => world.reset());

// --- fakes -----------------------------------------------------------------

/** An in-memory bucket answering the S3 calls the Worker makes. */
function fakeBucket(objects: Set<string>, pageSize = 1000): (request: { url: string; method: string }) => Response | undefined {
  return ({ url, method }) => {
    const parsed = new URL(url);
    if (parsed.host !== "s3.example.com") {
      return undefined;
    }
    assert.match(parsed.pathname, /^\/elek-uploads/);
    if (method === "GET") {
      const prefix = parsed.searchParams.get("prefix") ?? "";
      const matching = [...objects].filter((key) => key.startsWith(prefix)).sort();
      const start = Number(parsed.searchParams.get("continuation-token") ?? "0");
      const page = matching.slice(start, start + pageSize);
      const more = start + pageSize < matching.length;
      return new Response(
        `<ListBucketResult>${page.map((key) => `<Contents><Key>${key}</Key></Contents>`).join("")}` +
          `<IsTruncated>${more}</IsTruncated>${more ? `<NextContinuationToken>${start + pageSize}</NextContinuationToken>` : ""}` +
          "</ListBucketResult>",
      );
    }
    if (method === "DELETE") {
      objects.delete(decodeURIComponent(parsed.pathname.replace("/elek-uploads/", "")));
      return new Response(null, { status: 204 });
    }
    return undefined;
  };
}

function formOf(init: RequestInit | undefined): URLSearchParams {
  return new URLSearchParams(String(init?.body));
}

async function signInUser(): Promise<string> {
  const user = await createUser(env, { isActive: true, state: "register" });
  await createIdentity(env, { provider: "email", identity: "erik@deletion.test", user: user.id });
  return user.id;
}

function addAppleIdentity(userId: string, data: Record<string, unknown>): void {
  world.insert("identities", {
    id: `apple-${userId}`,
    provider: "apple",
    identity: `apple-sub-${userId}`,
    user_id: userId,
    password: "",
    data: JSON.stringify(data),
    created_at: Date.now(),
    updated_at: Date.now(),
  });
}

// --- bucket ----------------------------------------------------------------

describe("DELETE /user/deleteAccount: bucket", () => {
  it("deletes everything under the user's prefix and the recorded image paths, nothing else", async () => {
    const erik = await signInUser();
    const objects = new Set([
      `user/${erik}/a.jpg`,
      `user/${erik}/b.jpg`,
      `user/${erik}/thumbs/b.jpg`,
      "user/someone-else/c.jpg",
      "question/q1.jpg",
      "legacy/erik-old.jpg",
    ]);
    world.insert("images", {
      id: "img-legacy",
      created_by: erik,
      is_uploaded: 1,
      created_at: Date.now(),
      uploaded_at: Date.now(),
      path: "legacy/erik-old.jpg",
      thumbnail_path: "",
      is_safe: 1,
    });
    world.fetchHandler = fakeBucket(objects);

    const answer = await app.call("DELETE", "/user/deleteAccount", { userId: erik });
    assert.equal(answer.status, 204);
    assert.deepEqual([...objects].sort(), ["question/q1.jpg", "user/someone-else/c.jpg"]);
  });

  it("follows the listing pages", async () => {
    const erik = await signInUser();
    const objects = new Set(Array.from({ length: 25 }, (_, index) => `user/${erik}/${index}.jpg`));
    world.fetchHandler = fakeBucket(objects, 10);

    const answer = await app.call("DELETE", "/user/deleteAccount", { userId: erik });
    assert.equal(answer.status, 204);
    assert.equal(objects.size, 0);
  });

  it("keeps the account when the bucket refuses, so the user can retry", async () => {
    const erik = await signInUser();
    world.fetchHandler = ({ url }) =>
      new URL(url).host === "s3.example.com" ? new Response("boom", { status: 500 }) : undefined;

    const answer = await app.call("DELETE", "/user/deleteAccount", { userId: erik });
    assert.equal(answer.status, 502);
    assert.equal(world.rows("users").some((row) => row.id === erik), true);
  });

  it("signs the requests with SigV4 headers", async () => {
    const erik = await signInUser();
    let authorization = "";
    world.fetchHandler = (request) => {
      authorization = new Headers(request.init?.headers).get("authorization") ?? authorization;
      return fakeBucket(new Set())(request);
    };
    await app.call("DELETE", "/user/deleteAccount", { userId: erik });
    assert.match(
      authorization,
      /^AWS4-HMAC-SHA256 Credential=key\/\d{8}\/us-east-1\/s3\/aws4_request, SignedHeaders=host;x-amz-content-sha256;x-amz-date, Signature=[0-9a-f]{64}$/,
    );
  });
});

// --- Apple -----------------------------------------------------------------

describe("DELETE /user/deleteAccount: Apple", () => {
  it("revokes the stored refresh token with a signed client secret, then deletes the account", async () => {
    const erik = await signInUser();
    addAppleIdentity(erik, { appleRefreshToken: "r-token-1" });
    let revoke: URLSearchParams | undefined;
    world.fetchHandler = (request) => {
      if (request.url === "https://appleid.apple.com/auth/revoke") {
        revoke = formOf(request.init);
        return new Response(null, { status: 200 });
      }
      return fakeBucket(new Set())(request);
    };

    const answer = await app.call("DELETE", "/user/deleteAccount", { userId: erik });
    assert.equal(answer.status, 204);
    assert.ok(revoke !== undefined, "no revoke call");
    assert.equal(revoke.get("token"), "r-token-1");
    assert.equal(revoke.get("token_type_hint"), "refresh_token");
    assert.equal(revoke.get("client_id"), "apple-client");

    const [header, payload, signature] = (revoke.get("client_secret") ?? "").split(".");
    assert.ok(header !== undefined && payload !== undefined && signature !== undefined);
    const decode = (part: string): Record<string, unknown> =>
      JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(part.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0))));
    assert.deepEqual(decode(header), { alg: "ES256", kid: "KEY1234567", typ: "JWT" });
    assert.equal(decode(payload).iss, "TEAM123456");
    assert.equal(decode(payload).sub, "apple-client");
    assert.equal(decode(payload).aud, "https://appleid.apple.com");
    const raw = Uint8Array.from(atob(signature.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(signature.length / 4) * 4, "=")), (c) => c.charCodeAt(0));
    assert.equal(raw.length, 64);
    const valid = await crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      ec.publicKey,
      raw,
      new TextEncoder().encode(`${header}.${payload}`),
    );
    assert.equal(valid, true);

    assert.equal(world.rows("users").some((row) => row.id === erik), false);
  });

  it("treats an already revoked token (invalid_grant) as done", async () => {
    const erik = await signInUser();
    addAppleIdentity(erik, { appleRefreshToken: "gone" });
    world.fetchHandler = (request) =>
      request.url === "https://appleid.apple.com/auth/revoke"
        ? new Response('{"error":"invalid_grant"}', { status: 400 })
        : fakeBucket(new Set())(request);

    const answer = await app.call("DELETE", "/user/deleteAccount", { userId: erik });
    assert.equal(answer.status, 204);
  });

  it("keeps the account when Apple fails, so the user can retry", async () => {
    const erik = await signInUser();
    addAppleIdentity(erik, { appleRefreshToken: "r-token-2" });
    world.fetchHandler = (request) =>
      request.url === "https://appleid.apple.com/auth/revoke"
        ? new Response("down", { status: 503 })
        : fakeBucket(new Set())(request);

    const answer = await app.call("DELETE", "/user/deleteAccount", { userId: erik });
    assert.equal(answer.status, 502);
    assert.equal(world.rows("users").some((row) => row.id === erik), true);
  });

  it("still deletes an Apple account that has no stored refresh token", async () => {
    const erik = await signInUser();
    addAppleIdentity(erik, { sub: "x" });
    world.fetchHandler = fakeBucket(new Set());

    const answer = await app.call("DELETE", "/user/deleteAccount", { userId: erik });
    assert.equal(answer.status, 204);
    assert.equal(world.requests.some((request) => request.url.includes("appleid.apple.com")), false);
  });
});

// --- login stores the refresh token ------------------------------------------

// The key Apple signs ID tokens with.
const rsa = await crypto.subtle.generateKey(
  { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
  true,
  ["sign", "verify"],
);
const jwk = await crypto.subtle.exportKey("jwk", rsa.publicKey);

describe("POST /user/loginWithApple", () => {
  async function idToken(sub: string): Promise<string> {
    const part = (value: unknown): string => bytesToBase64Url(new TextEncoder().encode(JSON.stringify(value)));
    const input = `${part({ alg: "RS256", kid: "k1" })}.${part({
      iss: "https://appleid.apple.com",
      aud: "apple-client",
      sub,
      exp: Math.floor(Date.now() / 1000) + 600,
    })}`;
    const signature = new Uint8Array(
      await crypto.subtle.sign("RSASSA-PKCS1-v1_5", rsa.privateKey, new TextEncoder().encode(input)),
    );
    return `${input}.${bytesToBase64Url(signature)}`;
  }

  function appleServer(refreshToken: string | null): (request: { url: string; method: string; init?: RequestInit }) => Response | undefined {
    return ({ url, init }) => {
      if (url === "https://appleid.apple.com/auth/keys") {
        return Response.json({ keys: [{ kid: "k1", kty: "RSA", n: jwk.n, e: jwk.e }] });
      }
      if (url === "https://appleid.apple.com/auth/token") {
        assert.equal(formOf(init).get("grant_type"), "authorization_code");
        assert.equal(formOf(init).get("code"), "code-1");
        return refreshToken === null
          ? new Response("nope", { status: 400 })
          : Response.json({ refresh_token: refreshToken, access_token: "a" });
      }
      return undefined;
    };
  }

  function storedData(): Record<string, unknown> {
    const [row] = world.rows("identities").filter((candidate) => candidate.provider === "apple");
    assert.ok(row !== undefined);
    return JSON.parse(String(row.data)) as Record<string, unknown>;
  }

  it("stores the refresh token on a new identity", async () => {
    world.fetchHandler = appleServer("r-new");
    const answer = await app.call("POST", "/user/loginWithApple", {
      body: { idToken: await idToken("sub-1"), authorizationCode: "code-1" },
    });
    assert.equal(answer.status, 200);
    assert.equal(storedData().appleRefreshToken, "r-new");
  });

  it("replaces the token when an existing account logs in again", async () => {
    world.fetchHandler = appleServer("r-first");
    await app.call("POST", "/user/loginWithApple", { body: { idToken: await idToken("sub-2"), authorizationCode: "code-1" } });
    world.fetchHandler = appleServer("r-second");
    const answer = await app.call("POST", "/user/loginWithApple", {
      body: { idToken: await idToken("sub-2"), authorizationCode: "code-1" },
    });
    assert.equal(answer.status, 200);
    assert.equal(world.rows("identities").filter((row) => row.provider === "apple").length, 1);
    assert.equal(storedData().appleRefreshToken, "r-second");
  });

  it("logs in without a stored token when Apple refuses the code", async () => {
    world.fetchHandler = appleServer(null);
    const answer = await app.call("POST", "/user/loginWithApple", {
      body: { idToken: await idToken("sub-3"), authorizationCode: "code-1" },
    });
    assert.equal(answer.status, 200);
    assert.equal(storedData().appleRefreshToken, undefined);
  });

  it("answers 401 for a bad token (sanity)", async () => {
    world.fetchHandler = appleServer("x");
    const answer = await app.call("POST", "/user/loginWithApple", { body: { idToken: "junk", authorizationCode: "code-1" } });
    assert.equal(errorCodeOf(answer), "INVALID_ID_TOKEN");
  });
});
