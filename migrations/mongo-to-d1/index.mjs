#!/usr/bin/env node
/**
 * mongo-to-d1: import a MongoDB database (or a directory of `mongoexport`
 * output) into the elek D1 layout — the control database with the tenant
 * registry and admin accounts, plus one database per user.
 *
 * Usage: see README.md or `node index.mjs --help`.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { COLLECTIONS, COLLECTION_NAMES, TENANT_DEPENDENCIES, collectionByName } from "./lib/collections.mjs";
import { createD1Client } from "./lib/d1-api.mjs";
import { applyPlan, loadExistingRegistry } from "./lib/apply.mjs";
import {
  controlDatabaseName,
  controlSqlFile,
  resolveRegistryIds,
  tenantFileNames,
  tenantSqlFile,
} from "./lib/emit.mjs";
import { buildPlan } from "./lib/transform.mjs";
import { readDumpDirectory, readMongoDatabase } from "./lib/source.mjs";
import { splitSqlStatements } from "./lib/sql.mjs";

const TOOL_DIR = dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = resolve(TOOL_DIR, "../d1");
/** Every tenant migration (`NNNN_tenant*.sql`), in order. */
const TENANT_SCHEMA_PATHS = readdirSync(MIGRATIONS_DIR)
  .filter((name) => /^\d{4}_tenant.*\.sql$/.test(name))
  .sort()
  .map((name) => join(MIGRATIONS_DIR, name));

const BOOLEAN_FLAGS = new Set(["apply", "dry-run", "help", "placeholder-tenant-ids"]);
const VALUE_FLAGS = new Set(["input", "out", "mongo-uri", "mongo-db", "only", "env", "tenant-ids"]);

class UsageError extends Error {}

const USAGE = `Usage: node index.mjs (--input <dir> | --mongo-uri <uri>) [options]

Import MongoDB data into the elek D1 layout.

Input (exactly one):
  --input <dir>            mongoexport output: <collection>.json, NDJSON or JSON array
  --mongo-uri <uri>        live MongoDB connection string (needs the mongodb driver)
  --mongo-db <name>        database name for --mongo-uri (default: $MONGO_DB or "elek")

Output:
  --out <dir>              dump directory (default: out)
  --apply                  write through the Cloudflare D1 HTTP API instead of SQL files
                           (needs CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN)
  --tenant-ids <file>      JSON map/list of tenantKey -> D1 database id for dump mode
  --placeholder-tenant-ids dump mode without real ids: emit deterministic placeholder UUIDs

Selection and behaviour:
  --only a,b,c             import a subset of collections (default: all)
  --env dev|prod           D1 naming environment (default: dev)
  --dry-run                report rows per collection/tenant, write nothing
  -h, --help               this text

Collections: ${COLLECTION_NAMES.join(", ")}
`;

function parseArguments(argv) {
  const options = {
    apply: false,
    dryRun: false,
    help: false,
    placeholderTenantIds: false,
    only: [],
  };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "-h") {
      options.help = true;
      continue;
    }
    if (!argument.startsWith("--")) {
      throw new UsageError(`unexpected argument: ${argument}`);
    }
    const equals = argument.indexOf("=");
    const name = equals === -1 ? argument.slice(2) : argument.slice(2, equals);
    if (BOOLEAN_FLAGS.has(name)) {
      if (equals !== -1) {
        throw new UsageError(`--${name} does not take a value`);
      }
      if (name === "apply") options.apply = true;
      if (name === "dry-run") options.dryRun = true;
      if (name === "help") options.help = true;
      if (name === "placeholder-tenant-ids") options.placeholderTenantIds = true;
      continue;
    }
    if (!VALUE_FLAGS.has(name)) {
      throw new UsageError(`unknown flag --${name}`);
    }
    let value;
    if (equals !== -1) {
      value = argument.slice(equals + 1);
    } else {
      const next = argv[index + 1];
      if (next === undefined || next.startsWith("--")) {
        throw new UsageError(`--${name} needs a value`);
      }
      value = next;
      index += 1;
    }
    if (value.length === 0) {
      throw new UsageError(`--${name} needs a value`);
    }
    switch (name) {
      case "input":
        options.input = value;
        break;
      case "out":
        options.out = value;
        break;
      case "mongo-uri":
        options.mongoUri = value;
        break;
      case "mongo-db":
        options.mongoDb = value;
        break;
      case "only":
        options.only.push(...value.split(",").map((item) => item.trim()).filter((item) => item.length > 0));
        break;
      case "env":
        options.env = value;
        break;
      case "tenant-ids":
        options.tenantIds = value;
        break;
      default:
        throw new UsageError(`unknown flag --${name}`);
    }
  }
  return options;
}

function normalizeOptions(options) {
  const input = options.input;
  const mongoUri = options.mongoUri ?? (input === undefined ? process.env.MONGO_URI : undefined);
  if (input !== undefined && mongoUri !== undefined) {
    throw new UsageError("choose one input mode: --input <dir> or --mongo-uri <uri>");
  }
  if (input === undefined && mongoUri === undefined) {
    throw new UsageError("missing input: pass --input <dir> or --mongo-uri <uri>");
  }
  if (input !== undefined) {
    if (!existsSync(input)) {
      throw new UsageError(`--input ${input} does not exist`);
    }
    if (!statSync(input).isDirectory()) {
      throw new UsageError(`--input ${input} is not a directory`);
    }
  }
  const env = options.env ?? "dev";
  if (env !== "dev" && env !== "prod") {
    throw new UsageError(`--env must be dev or prod, got ${env}`);
  }
  const only = [];
  for (const name of options.only) {
    const collection = collectionByName(name);
    if (collection === null) {
      throw new UsageError(`--only: unknown collection ${name} (known: ${COLLECTION_NAMES.join(", ")})`);
    }
    if (!only.includes(collection.name)) {
      only.push(collection.name);
    }
  }
  if (options.apply && options.placeholderTenantIds) {
    throw new UsageError("--placeholder-tenant-ids is only for dump mode; --apply creates real databases");
  }
  if (options.tenantIds !== undefined && !existsSync(options.tenantIds)) {
    throw new UsageError(`--tenant-ids ${options.tenantIds} does not exist`);
  }
  if (options.apply) {
    const accountId = (process.env.CLOUDFLARE_ACCOUNT_ID ?? "").trim();
    const token = (process.env.CLOUDFLARE_API_TOKEN ?? "").trim();
    const missing = [];
    if (accountId.length === 0) missing.push("CLOUDFLARE_ACCOUNT_ID");
    if (token.length === 0) missing.push("CLOUDFLARE_API_TOKEN");
    if (missing.length > 0) {
      throw new UsageError(
        `--apply needs ${missing.join(" and ")} in the environment (the D1 HTTP API is used to create and write databases)`,
      );
    }
    return { ...options, input, mongoUri, env, only, accountId, token };
  }
  return { ...options, input, mongoUri, env, only };
}

function readTenantIds(path) {
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    throw new UsageError(`--tenant-ids ${path} is not valid JSON: ${error.message}`);
  }
  const ids = new Map();
  const add = (key, value, index) => {
    if (typeof key !== "string" || key.length === 0) {
      throw new UsageError(`--tenant-ids ${path}: entry ${index} has no tenant key`);
    }
    if (typeof value !== "string" || value.length === 0) {
      throw new UsageError(`--tenant-ids ${path}: tenant ${key} has no database id`);
    }
    ids.set(key, value);
  };
  const readEntry = (entry, index) => {
    if (entry === null || typeof entry !== "object" || Array.isArray(entry)) {
      throw new UsageError(`--tenant-ids ${path}: entry ${index} is not an object`);
    }
    add(
      entry.tenantKey ?? entry.tenant_key ?? entry.key,
      entry.databaseId ?? entry.d1_database_id ?? entry.database_id ?? entry.id,
      index,
    );
  };

  if (Array.isArray(parsed)) {
    parsed.forEach(readEntry);
  } else if (parsed !== null && typeof parsed === "object") {
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === "string") {
        add(key, value, key);
      } else {
        readEntry({ tenantKey: key, ...value }, key);
      }
    }
  } else {
    throw new UsageError(`--tenant-ids ${path}: expected a JSON object or array`);
  }
  return ids;
}

function schemaVersion() {
  try {
    return TENANT_SCHEMA_PATHS.reduce(
      (total, path) => total + splitSqlStatements(readFileSync(path, "utf8")).length,
      0,
    );
  } catch {
    return 0;
  }
}

function collectionReport(plan, source) {
  const report = {};
  for (const collection of COLLECTIONS) {
    const counts = plan.collectionCounts.get(collection.name);
    report[collection.name] = {
      present: source.present.has(collection.name),
      table: collection.table,
      imported: counts?.imported ?? 0,
      skipped: counts?.skipped ?? 0,
    };
  }
  return report;
}

function printCollectionSummary(plan, source, only = []) {
  console.log("collections:");
  for (const collection of COLLECTIONS) {
    const counts = plan.collectionCounts.get(collection.name);
    const selected = only.length === 0 || only.includes(collection.name);
    if (counts === undefined && (!source.present.has(collection.name) || !selected)) {
      continue;
    }
    const imported = counts?.imported ?? 0;
    const skippedCount = counts?.skipped ?? 0;
    console.log(
      `  ${collection.name.padEnd(16)} -> ${collection.table.padEnd(14)} imported ${String(imported).padStart(6)}` +
        (skippedCount > 0 ? `  skipped ${skippedCount}` : ""),
    );
  }
}

function printTenantSummary(plan) {
  const tenants = [...plan.tenants.values()].filter(
    (tenant) => tenant.statements.length + tenant.votes.length > 0 || tenant.registry,
  );
  console.log(`tenants: ${tenants.length}`);
  for (const tenant of tenants) {
    const counts = [...tenant.counts.entries()].map(([table, count]) => `${table}=${count}`).join(" ");
    console.log(`  ${tenant.tenantKey} -> ${tenant.databaseName} (${counts || "no rows"})`);
  }
}

function printWarnings(plan, limit = 12) {
  if (plan.warnings.length === 0) {
    return;
  }
  console.log(`warnings: ${plan.warnings.length}`);
  for (const warning of plan.warnings.slice(0, limit)) {
    const id = warning.id.length > 0 ? ` ${warning.id}` : "";
    console.log(`  ${warning.collection}${id}: ${warning.reason}`);
  }
  if (plan.warnings.length > limit) {
    console.log(`  ... ${plan.warnings.length - limit} more in report.json`);
  }
}

function printPasswordResets(plan, filePath) {
  const emails = [...plan.passwordResets].sort();
  if (emails.length === 0) {
    return;
  }
  console.log(`admin accounts that need a password reset: ${emails.length}${filePath ? ` (${filePath})` : ""}`);
  for (const email of emails.slice(0, 10)) {
    console.log(`  ${email}`);
  }
  if (emails.length > 10) {
    console.log(`  ... ${emails.length - 10} more`);
  }
}

function printNotes(options, source) {
  console.log(`source: ${source.kind} ${source.label}`);
  console.log(`environment: ${options.env} (control database ${controlDatabaseName(options.env)})`);
  if (options.only.length > 0) {
    for (const collection of options.only) {
      const dependencies = TENANT_DEPENDENCIES.get(collection) ?? [];
      const omitted = dependencies.filter((dependency) => !options.only.includes(dependency));
      if (omitted.length > 0) {
        console.log(
          `note: --only ${collection} does not import ${omitted.join(", ")}; its rows apply only when those ` +
            `rows already exist in the target tenant databases`,
        );
      }
    }
  }
}

function writeReport(path, report) {
  writeFileSync(path, `${JSON.stringify(report, null, 2)}\n`);
}

function reportFor({ plan, source, options, registryIds = new Map(), fileNames = new Map(), mode }) {
  return {
    tool: "migrations/mongo-to-d1",
    generatedAt: new Date().toISOString(),
    mode,
    env: options.env,
    source: { kind: source.kind, label: source.label },
    collections: collectionReport(plan, source),
    tenants: [...plan.tenants.values()]
      .filter((tenant) => tenant.statements.length + tenant.votes.length > 0 || tenant.registry)
      .map((tenant) => ({
        tenantKey: tenant.tenantKey,
        databaseName: tenant.databaseName,
        databaseId: registryIds.get(tenant.tenantKey) ?? null,
        registry: tenant.registry,
        file: fileNames.get(tenant.tenantKey) ?? null,
        rows: tenant.statements.length + tenant.votes.length,
        counts: Object.fromEntries(tenant.counts),
      })),
    control: {
      databaseName: controlDatabaseName(options.env),
      counts: Object.fromEntries(plan.control.counts),
    },
    warnings: plan.warnings,
    adminPasswordResets: [...plan.passwordResets].sort(),
  };
}

function writeDump({ plan, source, options, tenantIds }) {
  const { rows: registry, missing } = resolveRegistryIds(plan, tenantIds, {
    placeholder: options.placeholderTenantIds,
  });
  if (missing.length > 0) {
    throw new UsageError(
      `no D1 database id for ${missing.length} tenant(s): ${missing.slice(0, 10).join(", ")}` +
        `${missing.length > 10 ? ", ..." : ""}. ` +
        `Export the control registry with "wrangler d1 execute ${controlDatabaseName(options.env)} --remote ` +
        `--command 'SELECT tenant_key, d1_database_id FROM tenants'" into a JSON file and pass --tenant-ids <file>, ` +
        `or use --placeholder-tenant-ids for a rehearsal dump.`,
    );
  }

  const outDir = resolve(options.out);
  mkdirSync(outDir, { recursive: true });
  const registryIds = new Map(registry.map((row) => [row.tenant_key, row.d1_database_id]));
  const fileNames = tenantFileNames(plan);

  writeFileSync(join(outDir, "control.sql"), controlSqlFile(plan, registry));
  let tenantFiles = 0;
  for (const tenant of plan.tenants.values()) {
    if (tenant.statements.length + tenant.votes.length === 0) {
      continue;
    }
    const fileName = fileNames.get(tenant.tenantKey);
    writeFileSync(join(outDir, fileName), tenantSqlFile(plan, tenant, { fileName }));
    tenantFiles += 1;
  }

  const resetPath = join(outDir, "users-needing-password-reset.txt");
  writeFileSync(resetPath, [...plan.passwordResets].sort().map((email) => `${email}\n`).join(""));

  writeReport(
    join(outDir, "report.json"),
    reportFor({ plan, source, options, registryIds, fileNames, mode: "dump" }),
  );

  console.log("");
  printCollectionSummary(plan, source, options.only);
  console.log("");
  printTenantSummary(plan);
  console.log("");
  printPasswordResets(plan, resetPath);
  printWarnings(plan);
  console.log("");
  console.log(`wrote control.sql and ${tenantFiles} tenant file(s) to ${outDir}`);
  console.log(`apply a file with: wrangler d1 execute <database> --remote --file <file>`);
}

async function run() {
  const parsed = parseArguments(process.argv.slice(2));
  if (parsed.help === true) {
    process.stdout.write(USAGE);
    return;
  }
  const options = normalizeOptions(parsed);

  const source =
    options.input !== undefined
      ? readDumpDirectory(options.input, COLLECTIONS)
      : await readMongoDatabase(options.mongoUri, options.mongoDb ?? process.env.MONGO_DB ?? "elek", COLLECTIONS);

  const tenantIds = options.tenantIds !== undefined ? readTenantIds(options.tenantIds) : new Map();

  let client = null;
  let registry = new Map();
  if (options.apply && !options.dryRun) {
    client = createD1Client({ accountId: options.accountId, token: options.token });
    const controlDatabaseId = await client.findDatabaseId(controlDatabaseName(options.env));
    if (controlDatabaseId === undefined) {
      throw new Error(
        `control database ${controlDatabaseName(options.env)} does not exist; ` +
          `apply migrations/d1/0001_control.sql first (mise run db-migrate-remote)`,
      );
    }
    registry = await loadExistingRegistry(client, controlDatabaseId);
  }

  const plan = buildPlan({
    source,
    env: options.env,
    collections: options.only,
    extraTenantKeys: [...tenantIds.keys(), ...registry.keys()],
    schemaVersion: schemaVersion(),
  });

  for (const collection of options.only) {
    if (!source.present.has(collection)) {
      plan.warnings.push({
        collection,
        id: "",
        reason: `collection is not in the source ${source.label}`,
      });
    }
  }

  printNotes(options, source);

  if (options.dryRun) {
    console.log("dry run: nothing written");
    console.log("");
    printCollectionSummary(plan, source, options.only);
    console.log("");
    printTenantSummary(plan);
    console.log("");
    printPasswordResets(plan, null);
    printWarnings(plan);
    return;
  }

  if (options.apply) {
    const result = await applyPlan({
      client,
      plan,
      tenantSchemaPaths: TENANT_SCHEMA_PATHS,
      log: (message) => console.log(message),
    });
    const outDir = resolve(options.out);
    mkdirSync(outDir, { recursive: true });
    const resetPath = join(outDir, "users-needing-password-reset.txt");
    writeFileSync(resetPath, [...plan.passwordResets].sort().map((email) => `${email}\n`).join(""));
    const registryIds = new Map([...result.registry.entries()].map(([key, entry]) => [key, entry.databaseId]));
    writeReport(
      join(outDir, "report.json"),
      reportFor({ plan, source, options, registryIds, mode: "apply" }),
    );

    console.log("");
    printCollectionSummary(plan, source, options.only);
    console.log("");
    for (const tenant of result.tenants) {
      console.log(
        `  ${tenant.created ? "created" : "reused "} ${tenant.databaseName} (${tenant.rows} rows, id ${tenant.databaseId})`,
      );
    }
    console.log("");
    printPasswordResets(plan, resetPath);
    printWarnings(plan);
    console.log("");
    console.log(`applied to control database ${controlDatabaseName(options.env)} and ${result.tenants.length} tenant database(s)`);
    return;
  }

  writeDump({ plan, source, options, tenantIds });
}

run().catch((error) => {
  if (error instanceof UsageError) {
    console.error(`mongo-to-d1: ${error.message}`);
    console.error(`run with --help for usage`);
    process.exitCode = 2;
    return;
  }
  console.error(`mongo-to-d1: ${error.message}`);
  if (process.env.DEBUG === "1" && error.stack) {
    console.error(error.stack);
  }
  process.exitCode = 1;
});
