/**
 * Offline tests: a small `mongoexport` fixture directory is imported through the
 * CLI, the generated SQL is asserted per tenant, and the files are applied to
 * the real D1 schema in an in-memory SQLite database.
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
const TENANT_IDS = join(FIXTURES, "tenant-ids.json");
const MIGRATIONS = resolve(TOOL_DIR, "../../d1");
const TENANT_SCHEMA = readdirSync(MIGRATIONS)
  .filter((name) => /^\d{4}_tenant.*\.sql$/.test(name))
  .sort()
  .map((name) => join(MIGRATIONS, name));
const CONTROL_SCHEMA = join(MIGRATIONS, "0001_control.sql");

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

function importFixtures() {
  const out = tempDir();
  const result = runCli(["--input", FIXTURES, "--out", out, "--tenant-ids", TENANT_IDS]);
  assert.equal(result.status, 0, `CLI failed:\n${result.stderr}\n${result.stdout}`);
  return { out, result };
}

function rowOf(sql, table) {
  const lines = sql.split(/\r?\n/).filter((line) => line.startsWith(`INSERT OR REPLACE INTO ${table} (`));
  return lines;
}

test("writes a user row and the control registry entry for that user", () => {
  const { out } = importFixtures();
  try {
    const alice = readOut(out, "u_alice.sql");
    assert.match(
      alice,
      /INSERT OR REPLACE INTO users \(id, is_active, state, name, birthdate, categories, labels, likes, dislikes, comments, chats, created_at, updated_at, profile_image, is_profile_image_safe, chat_threshold, notify_on_publish, notify_on_follow, notify_on_reply\) VALUES \('u_alice', 1, 'categories', 'Alice', 641520000000, '\["cat1","cat2"\]', '\["label-a"\]', 3, 1, 2, '\["chat1"\]', 1704067200000, 1706745600000, 'users\/u_alice\/avatar\.jpg', 1, 70, 1, 0, 1\);/,
    );

    const control = readOut(out, "control.sql");
    assert.match(
      control,
      /INSERT OR REPLACE INTO tenants \(tenant_key, d1_database_id, d1_database_name, schema_version, created_at\) VALUES \('u_alice', '11111111-1111-4111-8111-111111111111', 'elek-dev-u-u_alice', 50, 1704067200000\);/,
    );
    assert.match(control, /'elek-dev-u-u_bob', 50/);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test("writes the identity into the user's own database", () => {
  const { out } = importFixtures();
  try {
    const alice = readOut(out, "u_alice.sql");
    assert.match(
      alice,
      /INSERT OR REPLACE INTO identities \(id, provider, identity, user_id, password, data, created_at, updated_at\) VALUES \('id_alice_email', 'email', 'alice@example\.com', 'u_alice', '\$2b\$10\$[^']+', '\{\}', 1704067200000, 1704067200000\);/,
    );
    // The identity must not leak into the other user's database.
    assert.doesNotMatch(readOut(out, "u_bob.sql"), /INSERT OR REPLACE INTO identities/);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test("writes a question into its creator's database with one choices row per choice and dates in unix ms", () => {
  const { out } = importFixtures();
  try {
    const alice = readOut(out, "u_alice.sql");
    assert.match(
      alice,
      /INSERT OR REPLACE INTO questions \(id, is_active, text, category, votes, skips, likes, dislikes, comments, created_at, created_by, updated_at, updated_by, approved_at, approved_by, sentence, target_label\) VALUES \('q1', 1, 'Which do you prefer\?', 'cat1', 3, 1, 2, 0, 1, 1704326400000, 'u_alice', 1704412800000, NULL, 1704499200000, 'admin1', 'A is more popular', '\["safe","opinion"\]'\);/,
    );
    // Choices keep their order in `position` and follow their question.
    assert.match(
      alice,
      /INSERT OR REPLACE INTO choices \(id, question_id, text, votes, label, position\) VALUES \('c1a', 'q1', 'A', 2, 'a', 0\);\nINSERT OR REPLACE INTO choices \(id, question_id, text, votes, label, position\) VALUES \('c1b', 'q1', 'B', 1, NULL, 1\);/,
    );
    assert.ok(alice.indexOf("INTO questions") < alice.indexOf("INTO choices"));
    // A question belongs to exactly one tenant database, and so do its choices.
    assert.doesNotMatch(readOut(out, "u_bob.sql"), /INSERT OR REPLACE INTO (questions|choices)/);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test("writes votes into the voter's database and defers the cross-tenant foreign key", () => {
  const { out } = importFixtures();
  try {
    const bob = readOut(out, "u_bob.sql");
    assert.match(
      bob,
      /INSERT OR REPLACE INTO votes \(id, user_id, question_id, choice_id, created_at\) VALUES \('v_bob_q1', 'u_bob', 'q1', 'c1a', 1704672000000\);/,
    );
    assert.match(bob, /PRAGMA defer_foreign_keys = on;\nINSERT OR REPLACE INTO votes .*v_bob_q1.*\nPRAGMA defer_foreign_keys = off;/);

    // Alice's vote answers her own question, so her file needs no pragma.
    const alice = readOut(out, "u_alice.sql");
    assert.match(alice, /INSERT OR REPLACE INTO votes .*'v_alice_q2', 'u_alice', 'q2', 'c1b'/);
    assert.doesNotMatch(alice, /PRAGMA defer_foreign_keys/);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test("fans categories out into every tenant database", () => {
  const { out } = importFixtures();
  try {
    for (const file of ["u_alice.sql", "u_bob.sql"]) {
      const sql = readOut(out, file);
      assert.equal(rowOf(sql, "categories").length, 2, `${file} should hold both category copies`);
      assert.match(sql, /INSERT OR REPLACE INTO categories .* VALUES \('cat1', 'General', 1, 3, 1, 'admin1', NULL, 1701388800000, 1704067200000, 1\);/);
    }
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test("writes a chat with two participants and its messages into the creator's database", () => {
  const { out } = importFixtures();
  try {
    const alice = readOut(out, "u_alice.sql");
    assert.match(
      alice,
      /INSERT OR REPLACE INTO chats \(id, participants, created_at, updated_at, last_message_id, last_message_content\) VALUES \('chat1', '\[\{"userId":"u_alice","lastViewedAt":"2024-01-11T00:00:00\.000Z"\},\{"userId":"u_bob"\}\]', 1704931200000, 1705017600000, 'm2', 'see you'\);/,
    );
    // Display fields of the Mongo participant are not stored, and both messages
    // live next to the chat (messages.chat_id has a foreign key to chats).
    assert.doesNotMatch(alice, /"name":"Alice"/);
    assert.equal(rowOf(alice, "messages").length, 2);
    assert.doesNotMatch(readOut(out, "u_bob.sql"), /INSERT OR REPLACE INTO (chats|messages)/);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test("writes a blocked user into the blocker's database", () => {
  const { out } = importFixtures();
  try {
    assert.match(
      readOut(out, "u_bob.sql"),
      /INSERT OR REPLACE INTO blocked_users \(id, user_id, blocked_user_id, created_at\) VALUES \('blk1', 'u_bob', 'u_alice', 1705104000000\);/,
    );
    assert.doesNotMatch(readOut(out, "u_alice.sql"), /INSERT OR REPLACE INTO blocked_users/);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test("writes admin users and sessions into the control database with an unusable password", () => {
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
      /INSERT OR REPLACE INTO admin_sessions \(id, admin_user_id, tenant_key, created_at, expires_at\) VALUES \('sess1', 'admin1', '', 1705190400000, 1705276800000\);/,
    );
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
    assert.equal(report.tenants.length, 2);
    assert.equal(report.tenants[0].counts.categories, 2);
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
    assert.match(result.stdout, /tenants: 2/);
  } finally {
    rmSync(dirname(out), { recursive: true, force: true });
  }
});

test("--only users imports the users and the registry only", () => {
  const out = tempDir();
  const result = runCli(["--input", FIXTURES, "--out", out, "--tenant-ids", TENANT_IDS, "--only", "users"]);
  try {
    assert.equal(result.status, 0, result.stderr);
    const alice = readOut(out, "u_alice.sql");
    assert.match(alice, /INSERT OR REPLACE INTO users/);
    assert.doesNotMatch(alice, /INSERT OR REPLACE INTO (identities|questions|votes|categories|chats)/);
    assert.match(readOut(out, "control.sql"), /INSERT OR REPLACE INTO tenants/);
    assert.doesNotMatch(readOut(out, "control.sql"), /INSERT OR REPLACE INTO admin_users/);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test("dump mode needs database ids, or explicit placeholder ids", () => {
  const out = tempDir();
  try {
    const missing = runCli(["--input", FIXTURES, "--out", out]);
    assert.equal(missing.status, 2);
    assert.match(missing.stderr, /no D1 database id for 2 tenant/);
    assert.match(missing.stderr, /--tenant-ids/);

    const first = runCli(["--input", FIXTURES, "--out", join(out, "a"), "--placeholder-tenant-ids"]);
    const second = runCli(["--input", FIXTURES, "--out", join(out, "b"), "--placeholder-tenant-ids"]);
    assert.equal(first.status, 0, first.stderr);
    assert.equal(second.status, 0, second.stderr);
    assert.equal(readOut(join(out, "a"), "control.sql"), readOut(join(out, "b"), "control.sql"));
    assert.match(readOut(join(out, "a"), "control.sql"), /'u_alice', '[0-9a-f-]{36}', 'elek-dev-u-u_alice'/);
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

test("argument validation rejects mixed inputs, unknown collections and placeholders with --apply", () => {
  const mixed = runCli(["--input", FIXTURES, "--mongo-uri", "mongodb://localhost:27017", "--out", tempDir()]);
  assert.equal(mixed.status, 2);
  assert.match(mixed.stderr, /choose one input mode/);

  const unknown = runCli(["--input", FIXTURES, "--only", "nope"]);
  assert.equal(unknown.status, 2);
  assert.match(unknown.stderr, /unknown collection nope/);

  const placeholderApply = runCli(
    [
      "--input",
      FIXTURES,
      "--apply",
      "--placeholder-tenant-ids",
    ],
    { CLOUDFLARE_ACCOUNT_ID: "account", CLOUDFLARE_API_TOKEN: "token" },
  );
  assert.equal(placeholderApply.status, 2);
  assert.match(placeholderApply.stderr, /--placeholder-tenant-ids is only for dump mode/);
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
    const tenantSchema = TENANT_SCHEMA.map((file) => readFileSync(file, "utf8")).join("\n");
    for (const file of ["u_alice.sql", "u_bob.sql"]) {
      const database = new DatabaseSync(":memory:");
      database.exec(tenantSchema);
      // wrangler sends a file as one batch (one transaction), which is what lets
      // the vote block defer and discard its cross-database reference.
      database.exec("BEGIN");
      database.exec(readOut(out, file));
      database.exec("COMMIT");
      assert.equal(database.prepare("SELECT COUNT(*) AS count FROM users").get().count, 1);
      database.close();
    }

    const control = new DatabaseSync(":memory:");
    control.exec(readFileSync(CONTROL_SCHEMA, "utf8"));
    control.exec(readOut(out, "control.sql"));
    assert.equal(control.prepare("SELECT COUNT(*) AS count FROM tenants").get().count, 2);
    assert.equal(control.prepare("SELECT COUNT(*) AS count FROM admin_users").get().count, 1);
    assert.equal(control.prepare("SELECT COUNT(*) AS count FROM admin_sessions").get().count, 1);
    control.close();
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});
