/**
 * The category routes of src/routes/categories.ts, ported from
 * cmd/api/handler/category/*.go.
 *
 * Categories are global and live in the one shared data database: a create
 * writes a single `categories` row and a list reads them back, one entry per
 * category.
 *
 * Run with `node --test test/categories.test.ts`.
 */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import type { Env } from "../src/core.ts";
import { insertUser, registerAll } from "./vote-fixtures.ts";
import { installFetch, World } from "./fake-d1.ts";
import { TestRouter } from "./harness.ts";

const world = new World();
const env: Env = world.env();
const app = new TestRouter(env);
registerAll(app.router);
const restore = installFetch(world);
after(() => restore());

const ANNA = "anna";
const BRUNO = "bruno";
const CARLA = "carla";

before(() => {
  insertUser(world, { id: ANNA, name: "Anna" });
  insertUser(world, { id: BRUNO, name: "Bruno" });
  insertUser(world, { id: CARLA, name: "Carla" });
});

describe("GET /category/listCategories", () => {
  it("answers null when there is no category at all", async () => {
    const answer = await app.call("GET", "/category/listCategories", { userId: ANNA });
    assert.equal(answer.status, 200);
    assert.equal(answer.text, "null");
  });
});

describe("POST /category/create", () => {
  it("writes one category row and answers its id", async () => {
    const answer = await app.call("POST", "/category/create", { userId: ANNA, body: { label: "music" } });
    assert.equal(answer.status, 200);
    const id = (answer.body as { id: string }).id;
    assert.equal(typeof id, "string");
    assert.equal(id.length, 27, "the id is a ksuid");

    const rows = world.rows("categories");
    assert.equal(rows.length, 1);
    const [row] = rows;
    assert.equal(row?.id, id);
    assert.equal(row?.label, "music");
    assert.equal(row?.is_active, 1);
    assert.equal(row?.created_by, "user_id", "the Go handler hardcoded the author");
  });

  it("lists one entry per category", async () => {
    const answer = await app.call("GET", "/category/listCategories", { userId: ANNA });
    assert.equal(answer.status, 200);
    const body = answer.body as Array<{ id: string; label: string }>;
    assert.equal(body.length, 1);
    assert.equal(body[0]?.label, "music");
  });

  it("orders the categories by creation time", async () => {
    const second = await app.call("POST", "/category/create", { userId: ANNA, body: { label: "sport" } });
    assert.equal(second.status, 200);
    const answer = await app.call("GET", "/category/listCategories", { userId: BRUNO });
    const body = answer.body as Array<{ id: string; label: string }>;
    assert.deepEqual(
      body.map((category) => category.label),
      ["music", "sport"],
    );
  });

  // A duplicate label fails on the real ux_categories_label index and
  // createCategory re-throws it as the Go handler's 500 with the D1 message. The
  // fake D1 enforces NOT NULL but not unique indexes, so that path is left to
  // the real database.
});
