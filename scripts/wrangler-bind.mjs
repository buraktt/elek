#!/usr/bin/env node
// Bind the Cloudflare ids of one environment into the Worker configs before
// deploy. The committed wrangler.jsonc files hold placeholders: the account id
// is 32 zeros and each D1 database_id is the all-zero UUID. CI runs this after
// `tofu apply`, with the ids from `tofu output`, so real ids never land in git.
// It edits the CI checkout only.
//
// Usage: node scripts/wrangler-bind.mjs <staging|prod> <accountId> <controlDbId> <dataDbId> <storeId>

import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ENVIRONMENTS = ["staging", "prod"];
const ACCOUNT_PLACEHOLDER = "00000000000000000000000000000000";
const ACCOUNT_ID = /^[0-9a-f]{32}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
// The Secrets Store of the environment (secrets_store_secrets in both Workers).
const STORE_PLACEHOLDER = "__SECRETS_STORE_ID__";
const STORE_ID = /^[0-9a-f]{32}$/;
// Workers whose config references D1 or the account. The admin SPA has neither.
const CONFIGS = ["workers/api/wrangler.jsonc", "workers/admin-api/wrangler.jsonc"];

function fail(message) {
  console.error(`wrangler-bind: ${message}`);
  console.error("usage: wrangler-bind.mjs <staging|prod> <accountId> <controlDbId> <dataDbId> <storeId>");
  process.exit(2);
}

function bind(text, file, env, { accountId, controlId, dataId, storeId }) {
  let out = text.replaceAll(ACCOUNT_PLACEHOLDER, accountId).replaceAll(STORE_PLACEHOLDER, storeId);
  for (const [suffix, id] of [
    ["control", controlId],
    ["data", dataId],
  ]) {
    const name = `elek-${env}-${suffix}`;
    // database_name is always followed by database_id inside its D1 binding.
    const re = new RegExp(`("database_name": "${name}",\\s*"database_id": ")[^"]*(")`, "g");
    const count = [...out.matchAll(re)].length;
    if (count !== 1) {
      throw new Error(`${file}: expected one database_id for ${name}, found ${count}`);
    }
    out = out.replace(re, (_, before, after) => `${before}${id}${after}`);
  }
  return out;
}

const [env, accountId, controlId, dataId, storeId] = process.argv.slice(2);
if (!ENVIRONMENTS.includes(env)) fail(`unknown environment "${env ?? ""}"`);
if (!ACCOUNT_ID.test(accountId ?? "")) fail("accountId must be 32 lowercase hex characters");
if (!UUID.test(controlId ?? "")) fail("controlDbId must be a D1 UUID");
if (!UUID.test(dataId ?? "")) fail("dataDbId must be a D1 UUID");
if (!STORE_ID.test(storeId ?? "")) fail("storeId must be 32 lowercase hex characters");

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
for (const file of CONFIGS) {
  const path = join(root, file);
  const text = await readFile(path, "utf8");
  await writeFile(path, bind(text, file, env, { accountId, controlId, dataId, storeId }));
  console.log(`bound ${file} for ${env}`);
}
