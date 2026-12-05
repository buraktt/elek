#!/usr/bin/env node
// Copies the legacy databases listed in the control registry into
// elek-<env>-data, the shared data database that the Workers bind as DATA_DB.
//
//   node scripts/merge-tenants.mjs --env dev [--dry-run]
//   mise run db-merge-tenants -- --env dev [--dry-run]
//
// Needs CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN with D1 read and write.
// The source databases are only read: nothing is modified or deleted. Rows go in
// with INSERT OR IGNORE, so a repeated run inserts nothing twice. Every source is
// checked against the target schema before the first write. A failed batch
// stops the run with exit code 1.

const API = "https://api.cloudflare.com/client/v4";
const PAGE_ROWS = 500;
const BATCH_STATEMENTS = 50;
const BATCH_BYTES = 64 * 1024;
const CATEGORIES = "categories";
const CATEGORY_COUNTERS = ["questions", "votes", "skips"];

// Product tables in foreign-key order. Categories are merged separately.
const TABLES = [
  "users",
  "identities",
  "refresh_tokens",
  "device_tokens",
  "questions",
  "question_moderation",
  "choices",
  "votes",
  "reactions",
  "comments",
  "chats",
  "messages",
  "followings",
  "blocked_users",
  "badges",
  "feed_items",
  "images",
];

const quote = (name) => `"${name}"`;

async function main() {
  const { values: options } = parseArgs({
    options: {
      env: { type: "string" },
      "dry-run": { type: "boolean", default: false },
    },
  });
  const env = options.env;
  if (!env || !/^[a-z][a-z0-9-]*$/.test(env)) {
    throw new Error("usage: node scripts/merge-tenants.mjs --env <env> [--dry-run]");
  }
  const dryRun = options["dry-run"];
  const cf = credentials();

  const controlId = await databaseIdByName(cf, `elek-${env}-control`);
  const dataId = await databaseIdByName(cf, `elek-${env}-data`);
  const sources = (
    await select(cf, controlId, "SELECT d1_database_id, d1_database_name FROM tenants ORDER BY created_at")
  ).map((row) => ({ id: row.d1_database_id, name: row.d1_database_name }));

  const targetTables = new Set(await tableNames(cf, dataId));
  const absent = [...TABLES, CATEGORIES].filter((table) => !targetTables.has(table));
  if (absent.length > 0) {
    throw new Error(`elek-${env}-data lacks ${absent.join(", ")}: apply migrations/d1/NNNN_data*.sql first`);
  }
  const targetColumns = new Map();
  for (const table of [...TABLES, CATEGORIES]) {
    targetColumns.set(table, await tableColumns(cf, dataId, table));
  }

  const plans = [];
  for (const source of sources) plans.push(await planSource(cf, source, targetColumns));
  const categories = await mergeCategories(cf, plans, targetColumns.get(CATEGORIES));

  console.log(`${dryRun ? "dry run: " : ""}${sources.length} source databases -> elek-${env}-data`);
  for (const table of TABLES) {
    const columns = targetColumns.get(table);
    const writer = dryRun ? null : new Writer(cf, dataId, table, columns);
    let read = 0;
    for (const plan of plans) {
      if (!plan.tables.has(table)) continue;
      for await (const row of readRows(cf, plan.source.id, table, columns)) {
        read += 1;
        const params = valuesOf(table, columns, row);
        if (writer) await writer.add(params);
      }
    }
    if (writer) await writer.flush();
    report(table, read, writer?.changed);
  }

  const writer = dryRun ? null : new Writer(cf, dataId, CATEGORIES, targetColumns.get(CATEGORIES));
  for (const params of categories) {
    if (writer) await writer.add(params);
  }
  if (writer) await writer.flush();
  report(CATEGORIES, categories.length, writer?.changed);
}

function report(name, count, inserted) {
  if (inserted === undefined) {
    console.log(`${name}: read ${count}`);
  } else {
    console.log(`${name}: read ${count}, inserted ${inserted}, ignored ${count - inserted}`);
  }
}

function credentials() {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const token = process.env.CLOUDFLARE_API_TOKEN;
  if (!accountId || !token) {
    throw new Error("CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN must be set");
  }
  return { accountId, token };
}

async function call(cf, path, body) {
  const response = await fetch(`${API}/accounts/${cf.accountId}${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { Authorization: `Bearer ${cf.token}`, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const envelope = await response.json().catch(() => null);
  if (!response.ok || envelope?.success !== true) {
    const detail = envelope?.errors?.map((error) => error.message).join("; ") || response.statusText;
    throw new Error(`Cloudflare API ${response.status} for ${path}: ${detail}`);
  }
  return envelope.result;
}

async function databaseIdByName(cf, name) {
  const ids = [];
  for (let page = 1; ; page += 1) {
    const databases = await call(cf, `/d1/database?per_page=100&page=${page}`);
    if (databases.length === 0) break;
    for (const database of databases) {
      if (database.name === name) ids.push(database.uuid ?? database.id);
    }
  }
  if (ids.length !== 1) throw new Error(`expected one D1 database named ${name}, found ${ids.length}`);
  return ids[0];
}

async function select(cf, databaseId, sql, params = []) {
  const [statement] = await call(cf, `/d1/database/${databaseId}/query`, { sql, params });
  if (!statement || statement.success === false) throw new Error(`query failed: ${sql}`);
  return statement.results;
}

async function writeBatch(cf, databaseId, statements) {
  const results = await call(cf, `/d1/database/${databaseId}/query`, { batch: statements });
  if (
    !Array.isArray(results) ||
    results.length !== statements.length ||
    results.some((result) => result.success === false)
  ) {
    throw new Error(`batch of ${statements.length} statements failed`);
  }
  return results.reduce((sum, result) => sum + (result.meta?.changes ?? 0), 0);
}

async function tableNames(cf, databaseId) {
  const rows = await select(cf, databaseId, "SELECT name FROM sqlite_master WHERE type = 'table'");
  return rows.map((row) => row.name).filter((name) => !/^(sqlite_|_cf_|d1_)/.test(name));
}

async function tableColumns(cf, databaseId, table) {
  const rows = await select(cf, databaseId, "SELECT name FROM pragma_table_info(?) ORDER BY cid", [table]);
  return rows.map((row) => row.name);
}

async function planSource(cf, source, targetColumns) {
  const names = new Set(await tableNames(cf, source.id));
  for (const name of names) {
    if (name !== "schema_migrations" && !targetColumns.has(name)) {
      throw new Error(`${source.name}: unknown table ${name}`);
    }
  }

  const tables = new Map();
  for (const [table, columns] of targetColumns) {
    if (!names.has(table)) continue;
    const sourceColumns = await tableColumns(cf, source.id, table);
    const missing = columns.filter((column) => !sourceColumns.includes(column));
    if (missing.length > 0) throw new Error(`${source.name}: ${table} lacks ${missing.join(", ")}`);
    const extra = sourceColumns.filter((column) => !columns.includes(column));
    const legacyChoices =
      table === "questions" && extra.length === 1 && extra[0] === "choices" && names.has("choices");
    if (extra.length > 0 && !legacyChoices) {
      const hint = extra.includes("choices") ? " (legacy JSON choices: upgrade this database before merging)" : "";
      throw new Error(`${source.name}: ${table} has unexpected columns ${extra.join(", ")}${hint}`);
    }
    tables.set(table, columns);
  }
  return { source, tables };
}

async function mergeCategories(cf, plans, columns) {
  const byId = new Map();
  for (const plan of plans) {
    if (!plan.tables.has(CATEGORIES)) continue;
    for await (const row of readRows(cf, plan.source.id, CATEGORIES, columns)) {
      const kept = byId.get(row.id);
      if (kept === undefined) {
        byId.set(row.id, { ...row });
      } else {
        for (const counter of CATEGORY_COUNTERS) kept[counter] += row[counter];
      }
    }
  }

  const labels = new Map();
  for (const row of byId.values()) {
    const other = labels.get(row.label);
    if (other !== undefined) {
      throw new Error(`categories: label "${row.label}" is used by ids ${other} and ${row.id}`);
    }
    labels.set(row.label, row.id);
  }
  return [...byId.values()].map((row) => valuesOf(CATEGORIES, columns, row));
}

async function* readRows(cf, databaseId, table, columns) {
  const sql = `SELECT rowid AS "__rowid", ${columns.map(quote).join(", ")} FROM ${quote(table)} WHERE rowid > ? ORDER BY rowid LIMIT ?`;
  let after = Number.MIN_SAFE_INTEGER;
  for (;;) {
    const rows = await select(cf, databaseId, sql, [after, PAGE_ROWS]);
    yield* rows;
    if (rows.length < PAGE_ROWS) return;
    after = rows[rows.length - 1].__rowid;
  }
}

function valuesOf(table, columns, row) {
  return columns.map((column) => {
    const value = row[column];
    if (value === null || typeof value === "string") return value;
    if (typeof value === "number" && Number.isFinite(value)) return value;
    throw new Error(`${table}.${column}: unsupported ${typeof value} value`);
  });
}

class Writer {
  constructor(cf, databaseId, table, columns) {
    this.cf = cf;
    this.databaseId = databaseId;
    this.sql = `INSERT OR IGNORE INTO ${quote(table)} (${columns.map(quote).join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`;
    this.pending = [];
    this.bytes = 0;
    this.changed = 0;
  }

  async add(params) {
    this.pending.push({ sql: this.sql, params });
    this.bytes += JSON.stringify(params).length;
    if (this.pending.length >= BATCH_STATEMENTS || this.bytes >= BATCH_BYTES) await this.flush();
  }

  async flush() {
    if (this.pending.length === 0) return;
    const statements = this.pending;
    this.pending = [];
    this.bytes = 0;
    this.changed += await writeBatch(this.cf, this.databaseId, statements);
  }
}

main().catch((error) => {
  console.error(`merge-tenants: ${error.message}`);
  process.exitCode = 1;
});
