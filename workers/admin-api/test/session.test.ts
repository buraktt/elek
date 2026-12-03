import test from "node:test";
import assert from "node:assert/strict";
import {
  buildClearedSessionCookie,
  buildSessionCookie,
  isSecureRequest,
  readCookie,
  signSessionId,
  verifySessionToken,
} from "../src/session.ts";

const SECRET = "test-session-secret";
const SESSION_ID = "a".repeat(64);

test("signSessionId and verifySessionToken roundtrip", async () => {
  const token = await signSessionId(SECRET, SESSION_ID);
  assert.match(token, /^[0-9a-f]{64}\.[A-Za-z0-9_-]+$/);
  assert.equal(await verifySessionToken(SECRET, token), SESSION_ID);
});

test("verifySessionToken rejects a tampered signature", async () => {
  const token = await signSessionId(SECRET, SESSION_ID);
  const [sessionId, signature] = token.split(".");
  assert.ok(sessionId !== undefined && signature !== undefined);
  const tampered = `${sessionId}.${signature.slice(0, -2)}AA`;
  assert.equal(await verifySessionToken(SECRET, tampered), null);
});

test("verifySessionToken rejects a token signed with another secret", async () => {
  const token = await signSessionId("another-secret", SESSION_ID);
  assert.equal(await verifySessionToken(SECRET, token), null);
});

test("verifySessionToken rejects malformed tokens", async () => {
  assert.equal(await verifySessionToken(SECRET, ""), null);
  assert.equal(await verifySessionToken(SECRET, "no-separator"), null);
  assert.equal(await verifySessionToken(SECRET, ".."), null);
  assert.equal(await verifySessionToken(SECRET, `${"z".repeat(64)}.abc`), null);
});

test("readCookie finds the session cookie among others", () => {
  assert.equal(readCookie("a=1; session=abc.def; b=2", "session"), "abc.def");
  assert.equal(readCookie("a=1", "session"), null);
  assert.equal(readCookie(null, "session"), null);
});

test("session cookies are HttpOnly, SameSite=Strict and Secure outside localhost", async () => {
  const token = await signSessionId(SECRET, SESSION_ID);
  const cookie = buildSessionCookie(token, true);
  assert.match(cookie, /^session=/);
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Strict/);
  assert.match(cookie, /Path=\//);
  assert.match(cookie, /Secure/);

  const localCookie = buildSessionCookie(token, false);
  assert.doesNotMatch(localCookie, /Secure/);

  const cleared = buildClearedSessionCookie(false);
  assert.match(cleared, /Max-Age=0/);
});

test("isSecureRequest is false only for local hosts", () => {
  assert.equal(isSecureRequest(new URL("http://localhost:8787/api/login")), false);
  assert.equal(isSecureRequest(new URL("http://127.0.0.1:8787/api/login")), false);
  assert.equal(isSecureRequest(new URL("https://admin.example.com/api/login")), true);
});
