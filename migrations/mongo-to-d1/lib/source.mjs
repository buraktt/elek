/**
 * The two input modes: a directory of `mongoexport` output (fully offline) or a
 * live MongoDB database through the `mongodb` driver.
 *
 * Both return the same shape:
 *
 *   { kind, label, docs: Map<collection, object[]>, present: Set<collection>, files?: Map }
 *
 * `normalizeValue` has already converted BSON/extended JSON, so the mappers in
 * `transform.mjs` never see an ObjectId or a `$date` wrapper.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileCandidates } from "./collections.mjs";
import { normalizeValue } from "./normalize.mjs";

/** Parse an NDJSON file or a JSON array; `mongoexport` emits both in the wild. */
export function parseDumpFile(content, fileName) {
  const trimmed = content.trim();
  if (trimmed.length === 0) {
    return [];
  }
  if (trimmed.startsWith("[")) {
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch (error) {
      throw new Error(`${fileName}: not a JSON array (${error.message})`);
    }
    if (!Array.isArray(parsed)) {
      throw new Error(`${fileName}: the top-level JSON value is not an array`);
    }
    return parsed.map((document) => normalizeValue(document));
  }

  const documents = [];
  const lines = trimmed.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (line.length === 0) {
      continue;
    }
    try {
      documents.push(normalizeValue(JSON.parse(line)));
    } catch (error) {
      throw new Error(`${fileName}:${index + 1}: not a JSON document (${error.message})`);
    }
  }
  return documents;
}

function existingFileIn(directory, names) {
  for (const name of names) {
    const path = join(directory, `${name}.json`);
    try {
      if (statSync(path).isFile()) {
        return path;
      }
    } catch {
      // missing, try the next alias
    }
  }
  return null;
}

/** Read `<collection>.json` (NDJSON or array) for every collection the tool knows. */
export function readDumpDirectory(directory, collections) {
  const docs = new Map();
  const present = new Set();
  const files = new Map();

  for (const collection of collections) {
    const path = existingFileIn(directory, fileCandidates(collection.name));
    if (path === null) {
      continue;
    }
    const parsed = parseDumpFile(readFileSync(path, "utf8"), path);
    const documents = parsed.filter((document) => document !== null && typeof document === "object");
    docs.set(collection.name, documents);
    present.add(collection.name);
    files.set(collection.name, path);
  }

  const nativeFiles = readdirSync(directory).filter((name) => name.endsWith(".json"));
  if (present.size === 0) {
    throw new Error(
      `${directory}: no known collection file found (expected one of ` +
        `${collections.map((collection) => `${collection.name}.json`).join(", ")}); ` +
        `found: ${nativeFiles.length === 0 ? "none" : nativeFiles.join(", ")}`,
    );
  }
  return { kind: "dump", label: directory, docs, present, files };
}

function redactUri(uri) {
  return uri.replace(/\/\/([^/@:]+):([^/@]*)@/, "//$1:***@");
}

/** Read every known collection from a live MongoDB database. */
export async function readMongoDatabase(uri, databaseName, collections) {
  let MongoClient;
  try {
    ({ MongoClient } = await import("mongodb"));
  } catch (error) {
    throw new Error(
      `--mongo-uri needs the mongodb driver: run npm install in migrations/mongo-to-d1 (${error.message})`,
    );
  }

  const client = new MongoClient(uri);
  await client.connect();
  try {
    const database = client.db(databaseName);
    const existing = new Set((await database.listCollections({}, { nameOnly: true }).toArray()).map((item) => item.name));
    const docs = new Map();
    const present = new Set();

    for (const collection of collections) {
      const sourceName = fileCandidates(collection.name).find((name) => existing.has(name));
      if (sourceName === undefined) {
        continue;
      }
      const raw = await database.collection(sourceName).find({}).toArray();
      const documents = raw.map((document) => normalizeValue(document));
      docs.set(collection.name, documents);
      present.add(collection.name);
    }
    return { kind: "mongo", label: `${redactUri(uri)}/${databaseName}`, docs, present };
  } finally {
    await client.close();
  }
}
