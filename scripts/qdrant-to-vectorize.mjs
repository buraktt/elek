#!/usr/bin/env node
// One-off: copy the question vectors of the Qdrant collection `questions_bgem3`
// into the Vectorize index `elek-<env>-questions` (vector id = question id).
//
//   node scripts/qdrant-to-vectorize.mjs --env staging [--dry-run]
//
// Needs QDRANT_HOSTNAME, QDRANT_API_KEY (and QDRANT_TLS_ENABLED=false for plain
// http) for the source, and CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN with
// Vectorize edit for the target. Re-running overwrites the same ids.
// Qdrant is no longer part of the product: this exists only to seed the index.

const BATCH = 500;

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name) => {
  const i = args.indexOf(name);
  return i === -1 ? undefined : args[i + 1];
};

const env = option("--env");
if (!["dev", "staging", "prod"].includes(env ?? "")) {
  console.error("usage: qdrant-to-vectorize.mjs --env dev|staging|prod [--dry-run]");
  process.exit(2);
}
const need = (name) => {
  const value = (process.env[name] ?? "").trim();
  if (value === "") {
    console.error(`${name} must be set`);
    process.exit(2);
  }
  return value;
};
const qdrantHost = need("QDRANT_HOSTNAME");
const qdrantKey = need("QDRANT_API_KEY");
const scheme = process.env.QDRANT_TLS_ENABLED === "false" ? "http" : "https";
const dryRun = flag("--dry-run");
const account = dryRun ? "" : need("CLOUDFLARE_ACCOUNT_ID");
const token = dryRun ? "" : need("CLOUDFLARE_API_TOKEN");
const index = `elek-${env}-questions`;
const DIMENSIONS = 1024;

async function scroll(offset) {
  const response = await fetch(`${scheme}://${qdrantHost}:6333/collections/questions_bgem3/points/scroll`, {
    method: "POST",
    headers: { "api-key": qdrantKey, "content-type": "application/json" },
    body: JSON.stringify({ limit: BATCH, offset, with_payload: ["questionId"], with_vector: true }),
  });
  if (!response.ok) throw new Error(`qdrant scroll: status ${response.status}`);
  return (await response.json()).result;
}

async function upsert(vectors) {
  const body = vectors.map((vector) => JSON.stringify(vector)).join("\n");
  const response = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${account}/vectorize/v2/indexes/${index}/upsert`,
    { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/x-ndjson" }, body },
  );
  const parsed = await response.json();
  if (!response.ok || parsed.success !== true) {
    throw new Error(`vectorize upsert: status ${response.status} ${JSON.stringify(parsed.errors)}`);
  }
}

let offset;
let copied = 0;
let skipped = 0;
const seen = new Set();
do {
  const page = await scroll(offset);
  const vectors = [];
  for (const point of page.points) {
    const id = point.payload?.questionId;
    if (typeof id !== "string" || id === "" || !Array.isArray(point.vector) || point.vector.length !== DIMENSIONS || seen.has(id)) {
      skipped++;
      continue;
    }
    seen.add(id);
    vectors.push({ id, values: point.vector });
  }
  if (!dryRun && vectors.length > 0) await upsert(vectors);
  copied += vectors.length;
  offset = page.next_page_offset ?? undefined;
  process.stdout.write(`\r${copied} vectors${dryRun ? " (dry run)" : ""} -> ${index}`);
} while (offset !== undefined);
console.log(`\ndone: ${copied} copied, ${skipped} skipped (missing id, wrong size or duplicate id)`);
