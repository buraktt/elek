import test from "node:test";
import assert from "node:assert/strict";
import { normalizePath, Router } from "../src/router.ts";

const handler = () => new Response("ok");

function router(): Router {
  const router = new Router();
  router.post("/api/users", handler);
  router.get("/api/users/search", handler);
  router.get("/api/user/:userId", handler);
  router.put("/api/question/:questionId/moderate", handler);
  router.post("/api/questions", handler);
  return router;
}

test("matches literal paths", () => {
  const match = router().match("GET", "/api/users/search");
  assert.ok(match);
  assert.deepEqual(match.params, {});
});

test("captures and decodes path parameters", () => {
  const match = router().match("GET", "/api/user/2abc%20def");
  assert.ok(match);
  assert.deepEqual(match.params, { userId: "2abc def" });

  const nested = router().match("PUT", "/api/question/2q/moderate");
  assert.ok(nested);
  assert.deepEqual(nested.params, { questionId: "2q" });
});

test("distinguishes methods on the same path", () => {
  const routerUnderTest = router();
  assert.ok(routerUnderTest.match("POST", "/api/users") !== null);
  assert.equal(routerUnderTest.match("GET", "/api/users"), null);
  assert.deepEqual(routerUnderTest.allowedMethods("/api/users"), ["POST"]);
  assert.deepEqual(routerUnderTest.allowedMethods("/api/unknown"), []);
});

test("tolerates a trailing slash and does not match extra segments", () => {
  assert.deepEqual(normalizePath("/api/users/"), "/api/users");
  assert.ok(router().match("GET", "/api/users/search/") !== null);
  assert.equal(router().match("GET", "/api/users/search/extra"), null);
  assert.equal(router().match("GET", "/api/users"), null);
});
