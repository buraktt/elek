/**
 * The category routes of src/routes/categories.ts, ported from
 * cmd/api/handler/category/*.go.
 *
 * Categories are global in the Go model and there is one database per user, so a
 * create writes every tenant database and a read folds the copies back by id
 * (data/categories.ts, the same approach as workers/admin-api/src/categories.ts).
 *
 * Run with `node --test test/categories.test.ts`.
 */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import type { Env } from "../src/core.ts";
import { insertUser, registerAll, tenantDatabase } from "./vote-fixtures.ts";
import { installFetch, World } from "./fake-d1.ts";
import { TestRouter } from "./harness.ts";
import { foldCategoryCopies, type CategoryCopy } from "../src/data/categories.ts";

const world = new World();
const env: Env = world.env();
const app = new TestRouter(env);
registerAll(app.router);
const restore = installFetch(world);
after(() => restore());

const ANNA = "anna";
const BRUNO = "bruno";
const CARLA = "carla";

let annaDb = "";
let brunoDb = "";
let carlaDb = "";

before(async () => {
  annaDb = await tenantDatabase(env, ANNA);
  brunoDb = await tenantDatabase(env, BRUNO);
  carlaDb = await tenantDatabase(env, CARLA);
  insertUser(world, annaDb, { id: ANNA, name: "Anna" });
  insertUser(world, brunoDb, { id: BRUNO, name: "Bruno" });
  insertUser(world, carlaDb, { id: CARLA, name: "Carla" });
});

describe("foldCategoryCopies", () => {
  const copy = (id: string, overrides: Partial<CategoryCopy> = {}): CategoryCopy => ({
    id,
    label: `label ${id}`,
    questions: 0,
    votes: 0,
    skips: 0,
    createdBy: "user_id",
    createdAt: "2024-01-01T00:00:00.000Z",
    isActive: true,
    ...overrides,
  });

  it("keeps one category per id and sums the counters of the copies", () => {
    const folded = foldCategoryCopies([
      copy("cat-1", { questions: 3, votes: 10, skips: 1 }),
      copy("cat-2", { questions: 1 }),
      copy("cat-1", { questions: 2, votes: 5, skips: 4 }),
    ]);
    assert.deepEqual(
      folded.map((category) => [category.id, category.questions, category.votes, category.skips]),
      [
        ["cat-1", 5, 15, 5],
        ["cat-2", 1, 0, 0],
      ],
    );
  });

  it("orders by creation time with the id as the tiebreaker", () => {
    const folded = foldCategoryCopies([
      copy("b", { createdAt: "2024-01-02T00:00:00.000Z" }),
      copy("c", { createdAt: "2024-01-01T00:00:00.000Z" }),
      copy("a", { createdAt: "2024-01-02T00:00:00.000Z" }),
    ]);
    assert.deepEqual(
      folded.map((category) => category.id),
      ["c", "a", "b"],
    );
  });

  it("keeps the earliest creation date and the first non-empty label", () => {
    const folded = foldCategoryCopies([
      copy("cat-1", { label: "", createdAt: "2024-01-02T00:00:00.000Z", isActive: false }),
      copy("cat-1", { label: "music", createdAt: "2024-01-01T00:00:00.000Z" }),
    ]);
    assert.equal(folded.length, 1);
    assert.equal(folded[0]?.label, "music");
    assert.equal(folded[0]?.createdAt, "2024-01-01T00:00:00.000Z");
    assert.equal(folded[0]?.isActive, true);
  });
});

describe("GET /category/listCategories", () => {
  it("answers null when there is no category at all", async () => {
    const answer = await app.call("GET", "/category/listCategories", { userId: ANNA });
    assert.equal(answer.status, 200);
    assert.equal(answer.text, "null");
  });
});

describe("POST /category/create", () => {
  it("writes one copy into every tenant database and answers its id", async () => {
    const answer = await app.call("POST", "/category/create", { userId: ANNA, body: { label: "music" } });
    assert.equal(answer.status, 200);
    const id = (answer.body as { id: string }).id;
    assert.equal(typeof id, "string");
    assert.equal(id.length, 27, "the id is a ksuid");

    for (const databaseId of [annaDb, brunoDb, carlaDb]) {
      const [row] = world.rows(databaseId, "categories");
      assert.equal(row?.id, id);
      assert.equal(row?.label, "music");
      assert.equal(row?.is_active, 1);
      assert.equal(row?.created_by, "user_id", "the Go handler hardcoded the author");
    }
  });

  it("lists one entry per category, not one per tenant copy", async () => {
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
