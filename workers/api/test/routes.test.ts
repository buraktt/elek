/**
 * The endpoint table of the four route modules, as cmd/api/main.go registered
 * it. A path or a method that drifts from the Go API breaks the mobile clients,
 * which send exactly these requests.
 *
 * Run with `node --test test/routes.test.ts`.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Router } from "../src/http.ts";
import { registerAll } from "./vote-fixtures.ts";

describe("route table", () => {
  const router = new Router();
  registerAll(router);
  const routes = router
    .routes()
    .map((route) => `${route.method} ${route.pattern}`)
    .sort();

  it("serves the question, vote, category and reaction endpoints of the Go API", () => {
    assert.deepEqual(routes, [
      "GET /category/listCategories",
      "GET /question/getLastQuestion",
      "GET /question/getNextQuestion",
      "GET /question/{questionId}",
      "GET /question/{questionId}/forVote",
      "GET /user/{id}/similarity",
      "GET /vote/getMyVotes",
      "GET /vote/{choiceId}/voters",
      "POST /category/create",
      "POST /reaction/create",
      "POST /reaction/remove/{reactionId}",
      "POST /vote/saveVote",
    ]);
  });

  it("matches a literal segment before a parameter", () => {
    assert.equal(router.match("GET", "/question/getLastQuestion")?.route.pattern, "/question/getLastQuestion");
    assert.equal(router.match("GET", "/question/getNextQuestion")?.route.pattern, "/question/getNextQuestion");
    const question = router.match("GET", "/question/2zuYJqBcC9welNTfYglbUgSxZ0P");
    assert.equal(question?.route.pattern, "/question/{questionId}");
    assert.equal(question?.params.questionId, "2zuYJqBcC9welNTfYglbUgSxZ0P");
    assert.equal(
      router.match("GET", "/question/2zuYJqBcC9welNTfYglbUgSxZ0P/forVote")?.route.pattern,
      "/question/{questionId}/forVote",
    );
  });

  it("answers 405 for a known path with the wrong method, like the Go mux", () => {
    assert.throws(() => router.match("DELETE", "/reaction/remove/abc"), /not allowed/);
  });
});
