#!/usr/bin/env node
/**
 * mongo-to-d1: import a MongoDB database (or a directory of `mongoexport`
 * output) into the elek D1 layout: the shared data database `elek-<env>-data`
 * and the control database `elek-<env>-control` with the admin accounts.
 *
 * Usage: see README.md or `node index.mjs --help`.
 */
import { existsSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { COLLECTIONS, COLLECTION_NAMES, DEPENDENCIES, collectionByName } from "./lib/collections.mjs";
import { createD1Client } from "./lib/d1-api.mjs";
import { applyPlan } from "./lib/apply.mjs";
import { controlDatabaseName, controlSqlFile, dataDatabaseName, dataSqlFile } from "./lib/emit.mjs";
import { buildPlan } from "./lib/transform.mjs";
import { readDumpDirectory, readMongoDatabase } from "./lib/source.mjs";

const BOOLEAN_FLAGS = new Set(["apply", "dry-run", "help"]);
const VALUE_FLAGS = new Set(["input", "out", "mongo-uri", "mongo-db", "only", "env"]);

class UsageError extends Error {}

const USAGE = `Usage: node index.mjs (--input <dir> | --mongo-uri <uri>) [options]

Import MongoDB data into the elek D1 layout.

Input (exactly one):
  --input <dir>            mongoexport output: <collection>.json, NDJSON or JSON array
  --mongo-uri <uri>        live MongoDB connection string (needs the mongodb driver)
  --mongo-db <name>        database name for --mongo-uri (default: $DB_NAME, then $MONGO_DB, then "elek")

Output:
  --out <dir>              dump directory (default: out)
  --apply                  write through the Cloudflare D1 HTTP API instead of SQL files
                           (needs CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN; the
                           databases must already exist)

Selection and behaviour:
  --only a,b,c             import a subset of collections (default: all)
  --env dev|staging|prod   D1 naming environment (default: dev)
  --dry-run                report rows per collection, write nothing
  -h, --help               this text

Collections: ${COLLECTION_NAMES.join(", ")}
`;

function parseArguments(argv) {
  const options = {
    apply: false,
    dryRun: false,
    help: false,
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
  if (env !== "dev" && env !== "staging" && env !== "prod") {
    throw new UsageError(`--env must be dev, staging or prod, got ${env}`);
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
  if (options.apply) {
    const accountId = (process.env.CLOUDFLARE_ACCOUNT_ID ?? "").trim();
    const token = (process.env.CLOUDFLARE_API_TOKEN ?? "").trim();
    const missing = [];
    if (accountId.length === 0) missing.push("CLOUDFLARE_ACCOUNT_ID");
    if (token.length === 0) missing.push("CLOUDFLARE_API_TOKEN");
    if (missing.length > 0) {
      throw new UsageError(`--apply needs ${missing.join(" and ")} in the environment (the D1 HTTP API is used to write rows)`);
    }
    return { ...options, input, mongoUri, env, only, accountId, token };
  }
  return { ...options, input, mongoUri, env, only };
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

function printNotes(options, source) {
  console.log(`source: ${source.kind} ${source.label}`);
  console.log(
    `environment: ${options.env} (data database ${dataDatabaseName(options.env)}, ` +
      `control database ${controlDatabaseName(options.env)})`,
  );
  for (const collection of options.only) {
    const dependencies = DEPENDENCIES.get(collection) ?? [];
    const omitted = dependencies.filter((dependency) => !options.only.includes(dependency));
    if (omitted.length > 0) {
      console.log(
        `note: --only ${collection} does not import ${omitted.join(", ")}; its rows apply only when those ` +
          `rows already exist in ${dataDatabaseName(options.env)}`,
      );
    }
  }
}

function reportFor({ plan, source, options, mode }) {
  return {
    tool: "migrations/mongo-to-d1",
    generatedAt: new Date().toISOString(),
    mode,
    env: options.env,
    source: { kind: source.kind, label: source.label },
    collections: collectionReport(plan, source),
    data: {
      databaseName: dataDatabaseName(options.env),
      counts: Object.fromEntries(plan.data.counts),
    },
    control: {
      databaseName: controlDatabaseName(options.env),
      counts: Object.fromEntries(plan.control.counts),
    },
    warnings: plan.warnings,
    adminPasswordResets: [...plan.passwordResets].sort(),
  };
}

function writeReviewFiles(plan, source, options, outDir, mode) {
  mkdirSync(outDir, { recursive: true });
  const resetPath = join(outDir, "users-needing-password-reset.txt");
  writeFileSync(resetPath, [...plan.passwordResets].sort().map((email) => `${email}\n`).join(""));
  writeFileSync(
    join(outDir, "report.json"),
    `${JSON.stringify(reportFor({ plan, source, options, mode }), null, 2)}\n`,
  );
  return resetPath;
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
      : await readMongoDatabase(options.mongoUri, options.mongoDb ?? process.env.DB_NAME ?? process.env.MONGO_DB ?? "elek", COLLECTIONS);

  const plan = buildPlan({ source, env: options.env, collections: options.only });

  for (const collection of options.only) {
    if (!source.present.has(collection)) {
      plan.warnings.push({ collection, id: "", reason: `collection is not in the source ${source.label}` });
    }
  }

  printNotes(options, source);

  if (options.dryRun) {
    console.log("dry run: nothing written");
    console.log("");
    printCollectionSummary(plan, source, options.only);
    console.log("");
    printPasswordResets(plan, null);
    printWarnings(plan);
    return;
  }

  const outDir = resolve(options.out ?? "out");

  if (options.apply) {
    const client = createD1Client({ accountId: options.accountId, token: options.token });
    await applyPlan({ client, plan, log: (message) => console.log(message) });
    const resetPath = writeReviewFiles(plan, source, options, outDir, "apply");

    console.log("");
    printCollectionSummary(plan, source, options.only);
    console.log("");
    printPasswordResets(plan, resetPath);
    printWarnings(plan);
    return;
  }

  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, "data.sql"), dataSqlFile(plan));
  writeFileSync(join(outDir, "control.sql"), controlSqlFile(plan));
  const resetPath = writeReviewFiles(plan, source, options, outDir, "dump");

  console.log("");
  printCollectionSummary(plan, source, options.only);
  console.log("");
  printPasswordResets(plan, resetPath);
  printWarnings(plan);
  console.log("");
  console.log(`wrote data.sql and control.sql to ${outDir}`);
  console.log(`apply with: wrangler d1 execute <database> --remote --file <file>`);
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
