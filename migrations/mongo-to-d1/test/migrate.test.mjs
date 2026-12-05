/**
 * Offline tests: a small `mongoexport` fixture directory is imported through the
 * CLI, the generated SQL is asserted, and the files are applied to the real D1
 * schemas in an in-memory SQLite database.
 *
 * No network and no Cloudflare credentials are used. `--apply` is exercised only
 * through its argument validation.
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { millis, normalizeValue } from "../lib/normalize.mjs";

const TOOL_DIR = dirname(fileURLToPath(import.meta.url));
const INDEX = resolve(TOOL_DIR, "../index.mjs");
const FIXTURES = resolve(TOOL_DIR, "fixtures");
const MIGRATIONS = resolve(TOOL_DIR, "../../d1");
/** Every migration of one database, in numeric order. */
function schemaOf(kind) {
  return readdirSync(MIGRATIONS)
    .filter((name) => new RegExp(`^\\d+_${kind}(\\.|_)`).test(name))
    .sort()
    .map((name) => readFileSync(join(MIGRATIONS, name), "utf8"))
    .join("\n");
}

const DATA_SCHEMA = schemaOf("data");
const CONTROL_SCHEMA = schemaOf("control");

function runCli(args, extraEnv = {}) {
  const env = { ...process.env, CLOUDFLARE_ACCOUNT_ID: "", CLOUDFLARE_API_TOKEN: "", ...extraEnv };
  return spawnSync(process.execPath, [INDEX, ...args], {
    cwd: TOOL_DIR,
    encoding: "utf8",
    env,
  });
}

function tempDir() {
  return mkdtempSync(join(tmpdir(), "mongo-to-d1-"));
}

function readOut(directory, name) {
  return readFileSync(join(directory, name), "utf8");
}

function importFixtures(extraArgs = []) {
  const out = tempDir();
  const result = runCli(["--input", FIXTURES, "--out", out, ...extraArgs]);
  assert.equal(result.status, 0, `CLI failed:\n${result.stderr}\n${result.stdout}`);
  return { out, result };
}

function rowOf(sql, table) {
  return sql.split(/\r?\n/).filter((line) => line.startsWith(`INSERT OR REPLACE INTO ${table} (`));
}

test("writes a user row into data.sql", () => {
  const { out } = importFixtures();
  try {
    assert.match(
      readOut(out, "data.sql"),
      /INSERT OR REPLACE INTO users \(id, is_active, state, name, birthdate, categories, labels, likes, dislikes, comments, chats, created_at, updated_at, profile_image, is_profile_image_safe, chat_threshold, notify_on_publish, notify_on_follow, notify_on_reply\) VALUES \('u_alice', 1, 'categories', 'Alice', 641520000000, '\["cat1","cat2"\]', '\["label-a"\]', 3, 1, 2, '\["chat1"\]', 1704067200000, 1706745600000, 'users\/u_alice\/avatar\.jpg', 1, 70, 1, 0, 1\);/,
    );
    assert.equal(rowOf(readOut(out, "data.sql"), "users").length, 2);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test("writes the identity with its owner's user_id", () => {
  const { out } = importFixtures();
  try {
    assert.match(
      readOut(out, "data.sql"),
      /INSERT OR REPLACE INTO identities \(id, provider, identity, user_id, password, data, created_at, updated_at\) VALUES \('id_alice_email', 'email', 'alice@example\.com', 'u_alice', '\$2b\$10\$[^']+', '\{\}', 1704067200000, 1704067200000\);/,
    );
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test("writes a question with one choices row per choice and dates in unix ms", () => {
  const { out } = importFixtures();
  try {
    const data = readOut(out, "data.sql");
    assert.match(
      data,
      /INSERT OR REPLACE INTO questions \(id, is_active, text, category, votes, skips, likes, dislikes, comments, created_at, created_by, updated_at, updated_by, approved_at, approved_by, sentence, target_label\) VALUES \('q1', 1, 'Which do you prefer\?', 'cat1', 3, 1, 2, 0, 1, 1704326400000, 'u_alice', 1704412800000, NULL, 1704499200000, 'admin1', 'A is more popular', NULL\);/,
    );
    // Moderation labels are a different concept and land in their own table.
    assert.match(
      data,
      /INSERT OR REPLACE INTO question_moderation \(question_id, transfer_moderated, transfer_moderated_at, transfer_moderated_by, moderation_labels\) VALUES \('q1', 1, NULL, NULL, '\["safe","opinion"\]'\);/,
    );
    assert.ok(data.indexOf("INTO questions") < data.indexOf("INTO question_moderation"));
    // Choices keep their order in `position` and follow their question.
    assert.match(
      data,
      /INSERT OR REPLACE INTO choices \(id, question_id, text, votes, label, position\) VALUES \('c1a', 'q1', 'A', 2, 'a', 0\);\nINSERT OR REPLACE INTO choices \(id, question_id, text, votes, label, position\) VALUES \('c1b', 'q1', 'B', 1, NULL, 1\);/,
    );
    assert.ok(data.indexOf("INTO questions") < data.indexOf("INTO choices"));
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test("writes votes without deferral when their questions are in the same file", () => {
  const { out } = importFixtures();
  try {
    const data = readOut(out, "data.sql");
    assert.match(
      data,
      /INSERT OR REPLACE INTO votes \(id, user_id, question_id, choice_id, created_at\) VALUES \('v_bob_q1', 'u_bob', 'q1', 'c1a', 1704672000000\);/,
    );
    assert.doesNotMatch(data, /PRAGMA defer_foreign_keys/);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test("defers the votes foreign key when their questions are not part of the import", () => {
  const { out } = importFixtures(["--only", "users,votes"]);
  try {
    assert.match(
      readOut(out, "data.sql"),
      /PRAGMA defer_foreign_keys = on;\nINSERT OR REPLACE INTO votes .*v_bob_q1.*\nINSERT OR REPLACE INTO votes .*v_alice_q2.*\nPRAGMA defer_foreign_keys = off;/,
    );
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test("writes each category once", () => {
  const { out } = importFixtures();
  try {
    const data = readOut(out, "data.sql");
    assert.equal(rowOf(data, "categories").length, 2);
    assert.match(data, /INSERT OR REPLACE INTO categories .* VALUES \('cat1', 'General', 1, 3, 1, 'admin1', NULL, 1701388800000, 1704067200000, 1\);/);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test("writes a chat with two participants and its messages", () => {
  const { out } = importFixtures();
  try {
    const data = readOut(out, "data.sql");
    assert.match(
      data,
      /INSERT OR REPLACE INTO chats \(id, participants, created_at, updated_at, last_message_id, last_message_content\) VALUES \('chat1', '\[\{"userId":"u_alice","lastViewedAt":"2024-01-11T00:00:00\.000Z"\},\{"userId":"u_bob"\}\]', 1704931200000, 1705017600000, 'm2', 'see you'\);/,
    );
    // Display fields of the Mongo participant are not stored.
    assert.doesNotMatch(data, /"name":"Alice"/);
    assert.equal(rowOf(data, "messages").length, 2);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test("writes a blocked user row", () => {
  const { out } = importFixtures();
  try {
    assert.match(
      readOut(out, "data.sql"),
      /INSERT OR REPLACE INTO blocked_users \(id, user_id, blocked_user_id, created_at\) VALUES \('blk1', 'u_bob', 'u_alice', 1705104000000\);/,
    );
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test("writes admin users and sessions into control.sql with an unusable password", () => {
  const { out } = importFixtures();
  try {
    const control = readOut(out, "control.sql");
    assert.match(
      control,
      /INSERT OR REPLACE INTO admin_users \(id, email, name, password_hash, roles, is_active, created_at, updated_at\) VALUES \('admin1', 'admin@example\.com', 'Root', 'bcrypt-migrated\$[0-9a-f]{64}', '\["admin"\]', 1, 1698796800000, 1704067200000\);/,
    );
    assert.doesNotMatch(control, /\$2b\$10\$/);
    assert.match(
      control,
      /INSERT OR REPLACE INTO admin_sessions \(id, admin_user_id, created_at, expires_at\) VALUES \('sess1', 'admin1', 1705190400000, 1705276800000\);/,
    );
    assert.doesNotMatch(control, /INTO tenants/);
    assert.equal(readOut(out, "users-needing-password-reset.txt"), "admin@example.com\n");
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test("skips rows that reference a missing user and counts them as warnings", () => {
  const { out } = importFixtures();
  try {
    const report = JSON.parse(readOut(out, "report.json"));
    assert.equal(report.collections.votes.imported, 2);
    assert.equal(report.collections.votes.skipped, 1);
    assert.deepEqual(report.warnings, [
      { collection: "votes", id: "v_orphan", reason: "user u_missing is not a user in the source" },
    ]);
    assert.equal(report.data.databaseName, "elek-dev-data");
    assert.equal(report.data.counts.categories, 2);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test("--dry-run reports counts and writes nothing", () => {
  const out = join(tempDir(), "dry");
  const result = runCli(["--input", FIXTURES, "--out", out, "--dry-run"]);
  try {
    assert.equal(result.status, 0, result.stderr);
    assert.equal(existsSync(out), false);
    assert.match(result.stdout, /dry run: nothing written/);
    assert.match(result.stdout, /votes\s+-> votes\s+imported\s+2\s+skipped 1/);
    assert.match(result.stdout, /elek-dev-data/);
  } finally {
    rmSync(join(out, ".."), { recursive: true, force: true });
  }
});

test("--only users imports the users only", () => {
  const { out } = importFixtures(["--only", "users"]);
  try {
    const data = readOut(out, "data.sql");
    assert.match(data, /INSERT OR REPLACE INTO users/);
    assert.doesNotMatch(data, /INSERT OR REPLACE INTO (identities|questions|votes|categories|chats)/);
    assert.doesNotMatch(readOut(out, "control.sql"), /INSERT OR REPLACE INTO admin_users/);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test("reads relaxed and canonical mongoexport extended JSON", () => {
  const document = normalizeValue({
    _id: { $oid: "507f1f77bcf86cd799439011" },
    createdAt: { $date: { $numberLong: "1700000000000" } },
    updatedAt: { $date: "2024-01-01T00:00:00.000Z" },
    counter: { $numberInt: "42" },
  });
  assert.equal(document._id, "507f1f77bcf86cd799439011");
  assert.equal(millis(document.createdAt), 1700000000000);
  assert.equal(millis(document.updatedAt), 1704067200000);
  assert.equal(document.counter, 42);
});

test("--apply --dry-run validates credentials but does not call the API", () => {
  const result = runCli(["--input", FIXTURES, "--apply", "--dry-run"], {
    CLOUDFLARE_ACCOUNT_ID: "account-id",
    CLOUDFLARE_API_TOKEN: "token",
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /dry run: nothing written/);
});

test("--apply without Cloudflare credentials fails before any network call", () => {
  const result = runCli(["--input", FIXTURES, "--apply"]);
  assert.equal(result.status, 2);
  assert.match(result.stderr, /CLOUDFLARE_ACCOUNT_ID/);
  assert.match(result.stderr, /CLOUDFLARE_API_TOKEN/);
});

test("argument validation rejects mixed inputs, unknown collections and removed flags", () => {
  const mixed = runCli(["--input", FIXTURES, "--mongo-uri", "mongodb://localhost:27017", "--out", tempDir()]);
  assert.equal(mixed.status, 2);
  assert.match(mixed.stderr, /choose one input mode/);

  const unknown = runCli(["--input", FIXTURES, "--only", "nope"]);
  assert.equal(unknown.status, 2);
  assert.match(unknown.stderr, /unknown collection nope/);

  const removed = runCli(["--input", FIXTURES, "--tenant-ids", "ids.json"]);
  assert.equal(removed.status, 2);
  assert.match(removed.stderr, /unknown flag --tenant-ids/);
});

test("the generated SQL applies to the real D1 schemas", async () => {
  let DatabaseSync;
  try {
    ({ DatabaseSync } = await import("node:sqlite"));
  } catch {
    test.skip("node:sqlite is not available");
    return;
  }
  const { out } = importFixtures();
  try {
    const data = new DatabaseSync(":memory:");
    data.exec(DATA_SCHEMA);
    // wrangler sends a file as one batch (one transaction), which is what lets
    // the vote block defer and discard its reference.
    data.exec("BEGIN");
    data.exec(readOut(out, "data.sql"));
    data.exec("COMMIT");
    assert.equal(data.prepare("SELECT COUNT(*) AS count FROM users").get().count, 2);
    assert.equal(data.prepare("SELECT COUNT(*) AS count FROM categories").get().count, 2);
    data.close();

    const control = new DatabaseSync(":memory:");
    control.exec(CONTROL_SCHEMA);
    control.exec(readOut(out, "control.sql"));
    assert.equal(control.prepare("SELECT COUNT(*) AS count FROM admin_users").get().count, 1);
    assert.equal(control.prepare("SELECT COUNT(*) AS count FROM admin_sessions").get().count, 1);
    control.close();
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});
