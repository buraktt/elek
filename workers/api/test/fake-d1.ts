/**
 * The Cloudflare account the API Worker runs against, in memory.
 *
 * `DATA_DB` and `CONTROL_DB` are real SQLite databases (node:sqlite) with the
 * schema of migrations/d1/0001_data.sql and 0001_control.sql applied, so the
 * NOT NULL and UNIQUE constraints are D1's own. The D1 binding surface the
 * Worker uses (prepare / bind / all / first / run / batch) is a thin adapter
 * over them. Vectorize is an in-memory binding that records its calls; the
 * remaining outbound calls (FCM, embeddings) go through `fetch`.
 */
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { bytesToBase64, type Env } from "../src/core.ts";

export type Row = Record<string, unknown>;

type Bindable = string | number | bigint | null | Uint8Array;

/** Every migration of one database, in numeric order (`0001`, `0002`, ...). */
function schemaOf(kind: "data" | "control"): string {
  const directory = new URL("../../../migrations/d1/", import.meta.url);
  return readdirSync(directory)
    .filter((name) => new RegExp(`^\\d+_${kind}(\\.|_)`).test(name))
    .sort()
    .map((name) => readFileSync(new URL(name, directory), "utf8"))
    .join("\n");
}

const DATA_SCHEMA = schemaOf("data");
const CONTROL_SCHEMA = schemaOf("control");

function openDatabase(schema: string): DatabaseSync {
  const db = new DatabaseSync(":memory:");
  db.exec(schema);
  return db;
}

/** The D1 binding surface the Worker calls, over one SQLite connection. */
function binding(db: DatabaseSync): D1Database {
  return {
    prepare(sql: string) {
      const statement = db.prepare(sql);
      let params: Bindable[] = [];
      const bound = {
        bind(...values: Bindable[]) {
          params = values;
          return bound;
        },
        async all<T>() {
          const results = (statement.all(...params) as Row[]).map((row) => ({ ...row })) as T[];
          return { results, success: true, meta: { changes: 0 } };
        },
        async first<T>() {
          const row = statement.get(...params) as Row | undefined;
          return row === undefined ? null : ({ ...row } as T);
        },
        async run() {
          const info = statement.run(...params);
          return { success: true, results: [], meta: { changes: Number(info.changes) } };
        },
      };
      return bound;
    },
    async batch(statements: Array<{ run(): Promise<unknown> }>) {
      // D1 runs a batch as one transaction: any failure rolls every statement back.
      db.exec("BEGIN");
      try {
        const results = [];
        for (const statement of statements) {
          results.push(await statement.run());
        }
        db.exec("COMMIT");
        return results;
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    },
  } as unknown as D1Database;
}

export class World {
  readonly data = openDatabase(DATA_SCHEMA);
  readonly control = openDatabase(CONTROL_SCHEMA);
  /** Vectors of the question index, keyed by id. */
  readonly vectors = new Map<string, number[]>();
  /** Every Vectorize binding call, in order. */
  readonly vectorizeCalls: Array<{ index: string; action: string; payload: unknown }> = [];
  /** Set to make every Vectorize call reject (the "is down" cases). */
  failVectorize = false;
  readonly requests: Array<{ url: string; method: string; body: unknown }> = [];
  /** Answers the outgoing requests a test expects; return undefined to fall through to the error. */
  fetchHandler: ((request: { url: string; method: string; init?: RequestInit }) => Response | undefined) | undefined;

  /** The binding surface `env.VECTORIZE_QUESTIONS`. */
  private vectorize(index: "questions"): Vectorize {
    const record = async (action: string, payload: unknown): Promise<void> => {
      if (this.failVectorize) {
        throw new Error("vectorize is down");
      }
      this.vectorizeCalls.push({ index, action, payload });
    };
    return {
      upsert: async (vectors: VectorizeVector[]) => {
        await record("upsert", vectors);
        for (const vector of vectors) {
          this.vectors.set(vector.id, [...vector.values]);
        }
        return { mutationId: "mutation" };
      },
      getByIds: async (ids: string[]) => {
        await record("getByIds", ids);
        return ids.flatMap((id) => {
          const values = this.vectors.get(id);
          return values === undefined ? [] : [{ id, values }];
        });
      },
      query: async (vector: number[], options?: VectorizeQueryOptions) => {
        await record("query", { vector, options });
        const matches = [...this.vectors.entries()]
          .map(([id, values]) => ({ id, score: cosine(vector, values), metadata: {} }))
          .sort((left, right) => right.score - left.score)
          .slice(0, options?.topK ?? 10);
        return { matches };
      },
      deleteByIds: async (ids: string[]) => {
        await record("deleteByIds", ids);
        for (const id of ids) {
          this.vectors.delete(id);
        }
        return { mutationId: "mutation" };
      },
    } as unknown as Vectorize;
  }

  env(): Env {
    return {
      DATA_DB: binding(this.data),
      CONTROL_DB: binding(this.control),
      ENVIRONMENT: "test",
      JWT_PRIVATE_KEY: "",
      JWT_PUBLIC_KEY: "",
      GOOGLE_CLIENT_ID: "google-client",
      APPLE_CLIENT_ID: "apple-client",
      S3_ENDPOINT: "https://s3.example.com",
      S3_REGION: "us-east-1",
      S3_BUCKET_NAME: "elek-uploads",
      S3_ACCESS_KEY_ID: "key",
      S3_SECRET_ACCESS_KEY: "secret",
      S3_PUBLIC_URL: "https://cdn.example.com",
      VECTORIZE_QUESTIONS: this.vectorize("questions"),
    } as Env;
  }

  /** Every row of a data table, in insertion order. */
  rows(table: string): Row[] {
    return (this.data.prepare(`SELECT * FROM ${table}`).all() as Row[]).map((row) => ({ ...row }));
  }

  /** Insert one row; the columns are the keys of `row`. Returns the row as given. */
  insert(table: string, row: Row): Row {
    const columns = Object.keys(row);
    const placeholders = columns.map(() => "?").join(", ");
    const values = columns.map((column) => (row[column] ?? null) as Bindable);
    this.data.prepare(`INSERT INTO ${table} (${columns.join(", ")}) VALUES (${placeholders})`).run(...values);
    return row;
  }

  /** Empty every data table and the vector index; the schema stays. */
  reset(): void {
    const tables = this.data
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
      .all() as Array<{ name: string }>;
    for (const { name } of tables) {
      this.data.exec(`DELETE FROM ${name}`);
    }
    this.vectors.clear();
    this.vectorizeCalls.length = 0;
    this.failVectorize = false;
    this.requests.length = 0;
    this.fetchHandler = undefined;
  }

  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const method = (init?.method ?? "GET").toUpperCase();
    const raw = typeof init?.body === "string" ? init.body : undefined;
    const body: unknown = raw === undefined ? undefined : JSON.parse(raw);
    this.requests.push({ url, method, body });

    const handled = this.fetchHandler?.({ url, method, ...(init === undefined ? {} : { init }) });
    if (handled !== undefined) {
      return Promise.resolve(handled);
    }

    throw new Error(`fake fetch: unexpected request ${method} ${url}`);
  }
}

function cosine(left: number[], right: number[]): number {
  let dot = 0;
  let normLeft = 0;
  let normRight = 0;
  const length = Math.min(left.length, right.length);
  for (let index = 0; index < length; index += 1) {
    dot += (left[index] as number) * (right[index] as number);
    normLeft += (left[index] as number) ** 2;
    normRight += (right[index] as number) ** 2;
  }
  if (normLeft === 0 || normRight === 0) {
    return 0;
  }
  return dot / (Math.sqrt(normLeft) * Math.sqrt(normRight));
}

/** Install the world as `fetch`; answers the restore function. */
export function installFetch(world: World): () => void {
  const original = globalThis.fetch;
  globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => world.fetch(input, init)) as typeof fetch;
  return () => {
    globalThis.fetch = original;
  };
}

/** A base64-encoded PEM pair for the access tokens. */
export async function generateJwtKeys(): Promise<{ privateKey: string; publicKey: string }> {
  const pair = await crypto.subtle.generateKey(
    {
      name: "RSASSA-PKCS1-v1_5",
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["sign", "verify"],
  );
  const pkcs8 = new Uint8Array(await crypto.subtle.exportKey("pkcs8", pair.privateKey));
  const spki = new Uint8Array(await crypto.subtle.exportKey("spki", pair.publicKey));
  return {
    privateKey: bytesToBase64(new TextEncoder().encode(toPem("PRIVATE KEY", pkcs8))),
    publicKey: bytesToBase64(new TextEncoder().encode(toPem("PUBLIC KEY", spki))),
  };
}

function toPem(label: string, der: Uint8Array): string {
  const base64 = bytesToBase64(der);
  const lines = base64.match(/.{1,64}/g) ?? [];
  return `-----BEGIN ${label}-----\n${lines.join("\n")}\n-----END ${label}-----\n`;
}
