#!/usr/bin/env node
// Create (or reset) the first admin account in the control database.
//
// The password is hashed with the same format the Worker verifies
// (`src/auth.ts`): pbkdf2-sha256$<iterations>$<salt base64>$<hash base64>.
//
// Usage:
//   node scripts/seed-admin.mjs --email admin@example.com --password 'secret'
//   ADMIN_EMAIL=... ADMIN_PASSWORD=... node scripts/seed-admin.mjs --remote
//
// Flags: --email, --password, --name, --roles, --database, --local, --remote
// Defaults: database elek-dev-control, local execution (pass --remote for the
// deployed database).
import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash, randomBytes, webcrypto } from "node:crypto";

// Must match PBKDF2_ITERATIONS in src/auth.ts (Workers cap: 100000).
const PBKDF2_ITERATIONS = 100_000;
const SALT_BYTES = 16;
const HASH_BYTES = 32;

function parseArguments(argv) {
  const options = {};
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (!argument.startsWith("--")) {
      continue;
    }
    const name = argument.slice(2);
    const next = argv[index + 1];
    if (next === undefined || next.startsWith("--")) {
      options[name] = true;
      continue;
    }
    options[name] = next;
    index += 1;
  }
  return options;
}

const options = parseArguments(process.argv.slice(2));

const email = String(options.email ?? process.env.ADMIN_EMAIL ?? "").trim();
const password = String(options.password ?? process.env.ADMIN_PASSWORD ?? "");
const name = String(options.name ?? process.env.ADMIN_NAME ?? "Admin");
const roles = String(options.roles ?? process.env.ADMIN_ROLES ?? "admin");
const database = String(options.database ?? process.env.ADMIN_CONTROL_DATABASE ?? "elek-dev-control");
const remote = options.remote === true;

if (email.length === 0 || password.length === 0) {
  console.error("usage: node scripts/seed-admin.mjs --email <email> --password <password> [--remote]");
  process.exit(1);
}

function bytesToBase64(bytes) {
  return Buffer.from(bytes).toString("base64");
}

async function hashPassword(plain) {
  const salt = randomBytes(SALT_BYTES);
  const key = await webcrypto.subtle.importKey("raw", Buffer.from(plain, "utf8"), "PBKDF2", false, ["deriveBits"]);
  const bits = await webcrypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: PBKDF2_ITERATIONS, hash: "SHA-256" },
    key,
    HASH_BYTES * 8,
  );
  return `pbkdf2-sha256$${PBKDF2_ITERATIONS}$${bytesToBase64(salt)}$${bytesToBase64(new Uint8Array(bits))}`;
}

function sqlLiteral(value) {
  return `'${String(value).replace(/'/g, "''")}'`;
}

const passwordHash = await hashPassword(password);
const now = Date.now();
const rolesJson = JSON.stringify(
  roles
    .split(",")
    .map((role) => role.trim())
    .filter((role) => role.length > 0),
);

// The id is derived from the email, so INSERT OR REPLACE resets the same row
// every time (this doubles as a password reset) instead of adding another admin.
const id = createHash("sha256").update(email.toLowerCase()).digest("hex").slice(0, 24);
const sql = [
  "INSERT OR REPLACE INTO admin_users (id, email, name, password_hash, roles, is_active, created_at, updated_at) VALUES (",
  [sqlLiteral(id), sqlLiteral(email.toLowerCase()), sqlLiteral(name), sqlLiteral(passwordHash), sqlLiteral(rolesJson), 1, now, now].join(
    ", ",
  ),
  ");",
].join("");

// Local runs must target the same databases `mise run dev` uses: the `local`
// wrangler environment and the shared state directory at the repository root.
const stateDirectory = resolve(dirname(fileURLToPath(import.meta.url)), "../../../.wrangler/state");
const args = remote
  ? ["wrangler", "d1", "execute", database, "--remote", "--command", sql]
  : ["wrangler", "d1", "execute", database, "--env", "local", "--local", "--persist-to", stateDirectory, "--command", sql];
console.log(`Seeding admin ${email} into ${database} (${remote ? "remote" : "local"})`);
const result = spawnSync("npx", args, { stdio: "inherit" });

if (result.status !== 0) {
  console.error("seed-admin: wrangler d1 execute failed");
  process.exit(result.status ?? 1);
}

console.log(`Admin account ${email} is ready.`);
