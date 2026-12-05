import test from "node:test";
import assert from "node:assert/strict";
import {
  formatPasswordHash,
  hashPassword,
  parsePasswordHash,
  parseRoles,
  PBKDF2_ITERATIONS,
  timingSafeEqual,
  verifyPassword,
} from "../src/auth.ts";

test("hashPassword produces the documented format and verifies", async () => {
  const hash = await hashPassword("correct horse battery staple", { iterations: 1000 });
  assert.match(hash, /^pbkdf2-sha256\$\d+\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$/);

  const parsed = parsePasswordHash(hash);
  assert.ok(parsed);
  assert.equal(parsed.iterations, 1000);

  assert.equal(await verifyPassword("correct horse battery staple", hash), true);
  assert.equal(await verifyPassword("wrong password", hash), false);
});

test("hashPassword salts each hash", async () => {
  const first = await hashPassword("same", { iterations: 100 });
  const second = await hashPassword("same", { iterations: 100 });
  assert.notEqual(first, second);
  assert.equal(await verifyPassword("same", first), true);
  assert.equal(await verifyPassword("same", second), true);
});

test("parsePasswordHash rejects foreign or malformed hashes", async () => {
  assert.equal(parsePasswordHash("$2b$10$abcdefghijklmnopqrstuv"), null);
  assert.equal(parsePasswordHash("pbkdf2-sha256$notanumber$c2FsdA==$aGFzaA=="), null);
  assert.equal(parsePasswordHash("pbkdf2-sha256$1000$c2FsdA=="), null);
  assert.equal(parsePasswordHash("sha256$1000$c2FsdA==$aGFzaA=="), null);
  assert.equal(await verifyPassword("anything", "$2b$10$abcdefghijklmnopqrstuv"), false);
});

test("formatPasswordHash and parsePasswordHash roundtrip", async () => {
  const salt = new Uint8Array([1, 2, 3, 4]);
  const hashBytes = new Uint8Array([9, 8, 7, 6]);
  const formatted = formatPasswordHash(PBKDF2_ITERATIONS, salt, hashBytes);
  const parsed = parsePasswordHash(formatted);
  assert.ok(parsed);
  assert.equal(parsed.iterations, PBKDF2_ITERATIONS);
  assert.deepEqual([...parsed.salt], [...salt]);
  assert.deepEqual([...parsed.hash], [...hashBytes]);
});

test("timingSafeEqual compares every byte including length", () => {
  assert.equal(timingSafeEqual(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2, 3])), true);
  assert.equal(timingSafeEqual(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2, 4])), false);
  assert.equal(timingSafeEqual(new Uint8Array([1, 2]), new Uint8Array([1, 2, 3])), false);
  assert.equal(timingSafeEqual(new Uint8Array([]), new Uint8Array([])), true);
});

test("parseRoles reads the admin_users roles column", () => {
  assert.deepEqual(parseRoles('["admin","moderator"]'), ["admin", "moderator"]);
  assert.deepEqual(parseRoles(["admin"]), ["admin"]);
  assert.deepEqual(parseRoles("not json"), []);
  assert.deepEqual(parseRoles(""), []);
  assert.deepEqual(parseRoles('{"admin":true}'), []);
});
