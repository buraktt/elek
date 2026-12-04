/**
 * A tiny in-memory stand-in for the parts of D1 and Vectorize the user routes
 * touch, so the tests exercise the real SQL and the real HTTP handlers.
 *
 * The Worker reaches tenant databases over the D1 HTTP API and the vectors over
 * the Vectorize REST API (`src/d1.ts`, `src/services.ts`), so one `fetch` stub is
 * enough to fake both. The SQL executor understands the handful of statements
 * `src/data/*.ts` emits: INSERT with a column list, SELECT with `= ?` / `IS NOT
 * NULL` / `<> ''` filters and `ORDER BY` / `LIMIT`, UPDATE with `SET col = ?`
 * assignments and a `col = ?` WHERE, DELETE with a `col = ?` WHERE.
 */
import { bytesToBase64, type Env } from "../src/core.ts";

export type Row = Record<string, unknown>;

interface Table {
  rows: Row[];
}

class Database {
  readonly tables = new Map<string, Table>();

  table(name: string): Table {
    const existing = this.tables.get(name);
    if (existing !== undefined) {
      return existing;
    }
    const created: Table = { rows: [] };
    this.tables.set(name, created);
    return created;
  }
}

const IDENTIFIER = "[A-Za-z_][A-Za-z0-9_]*";

function splitList(value: string): string[] {
  return value
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

/** Split a WHERE clause on the top-level ANDs (the statements here never nest). */
function splitAnd(clause: string): string[] {
  return clause.split(/\s+AND\s+/i).map((part) => part.trim());
}

function compare(left: unknown, right: unknown): number {
  const a = typeof left === "number" ? left : String(left ?? "");
  const b = typeof right === "number" ? right : String(right ?? "");
  if (typeof a === "number" && typeof b === "number") {
    return a - b;
  }
  return String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0;
}

/**
 * The NOT NULL columns of migrations/d1/0001_tenant.sql. D1 enforces them, so the
 * fake does too: writing null into one of these is a constraint error, not a
 * silently stored null.
 */
const NOT_NULL = new Set([
  "users.name",
  "users.categories",
  "users.labels",
  "users.chats",
  "users.profile_image",
  "identities.id",
  "identities.provider",
  "identities.identity",
  "identities.user_id",
  "identities.password",
  "identities.data",
  "identities.created_at",
  "identities.updated_at",
  "refresh_tokens.id",
  "refresh_tokens.user_id",
  "refresh_tokens.user_agent",
  "refresh_tokens.created_at",
  "images.id",
  "images.created_by",
  "images.is_uploaded",
  "images.created_at",
  "images.path",
  "images.thumbnail_path",
  "images.is_safe",
]);

interface Condition {
  column: string;
  kind: "eq" | "in" | "notNull" | "notEmpty" | "like";
  value?: unknown;
}

/**
 * Parse the WHERE of a statement. `params` is consumed in order; the caller
 * passes the parameter list and this returns the remaining offset.
 */
function parseConditions(clause: string, params: unknown[], offset: number): { conditions: Condition[]; used: number } {
  const conditions: Condition[] = [];
  let used = offset;
  for (const part of splitAnd(clause)) {
    const isNull = new RegExp(`^(${IDENTIFIER})\\s+IS\\s+NULL$`, "i").exec(part);
    if (isNull !== null) {
      conditions.push({ column: isNull[1] as string, kind: "eq", value: null });
      continue;
    }
    const notNull = new RegExp(`^(${IDENTIFIER})\\s+IS\\s+NOT\\s+NULL$`, "i").exec(part);
    if (notNull !== null) {
      conditions.push({ column: notNull[1] as string, kind: "notNull" });
      continue;
    }
    const notEmpty = new RegExp(`^(${IDENTIFIER})\\s*<>\\s*'(.*)'$`, "i").exec(part);
    if (notEmpty !== null) {
      conditions.push({ column: notEmpty[1] as string, kind: "notEmpty" });
      continue;
    }
    const inList = new RegExp(`^(${IDENTIFIER})\\s+IN\\s*\\(([?,\\s]+)\\)$`, "i").exec(part);
    if (inList !== null) {
      const count = (inList[2] as string).split("?").length - 1;
      conditions.push({ column: inList[1] as string, kind: "in", value: params.slice(used, used + count) });
      used += count;
      continue;
    }
    const equals = new RegExp(`^(${IDENTIFIER})\\s*=\\s*(\\?|'(.*)')$`, "i").exec(part);
    if (equals !== null) {
      if (equals[2] === "?") {
        conditions.push({ column: equals[1] as string, kind: "eq", value: params[used] });
        used += 1;
      } else {
        conditions.push({ column: equals[1] as string, kind: "eq", value: equals[3] });
      }
      continue;
    }
    const like = new RegExp(`^(${IDENTIFIER})\\s+LIKE\\s+\\?$`, "i").exec(part);
    if (like !== null) {
      conditions.push({ column: like[1] as string, kind: "like", value: params[used] });
      used += 1;
      continue;
    }
    throw new Error(`fake d1: unsupported condition "${part}"`);
  }
  return { conditions, used: used - offset };
}

function matches(row: Row, conditions: Condition[]): boolean {
  return conditions.every((condition) => {
    const value = row[condition.column];
    switch (condition.kind) {
      case "eq":
        return value === condition.value || String(value ?? "") === String(condition.value ?? "");
      case "in":
        return (condition.value as unknown[]).some((candidate) => String(value ?? "") === String(candidate ?? ""));
      case "notNull":
        return value !== null && value !== undefined;
      case "notEmpty":
        return value !== null && value !== undefined && String(value).length > 0;
      case "like":
        return String(value ?? "").includes(String(condition.value).replaceAll("%", ""));
    }
  });
}

export interface QueryResult {
  rows: Row[];
  changes: number;
}

/** Execute one statement of the supported subset. */
export function execute(database: Database, sql: string, params: unknown[]): QueryResult {
  const statement = sql.replace(/\s+/g, " ").trim();

  const insert = new RegExp(`^INSERT INTO (${IDENTIFIER}) \\(([^)]+)\\) VALUES \\(([^)]+)\\)$`, "i").exec(statement);
  if (insert !== null) {
    const table = database.table(insert[1] as string);
    const columns = splitList(insert[2] as string);
    const values = splitList(insert[3] as string);
    if (columns.length !== values.length) {
      throw new Error(`fake d1: column/value mismatch in "${statement}"`);
    }
    const row: Row = {};
    let used = 0;
    for (const [index, column] of columns.entries()) {
      const value = values[index] as string;
      if (value === "?") {
        row[column] = params[used] ?? null;
        used += 1;
      } else if (value.toUpperCase() === "NULL") {
        row[column] = null;
      } else if (value.startsWith("'") && value.endsWith("'")) {
        row[column] = value.slice(1, -1);
      } else {
        row[column] = Number(value);
      }
    }
    if (params.length !== used) {
      throw new Error(`fake d1: expected ${used} parameters for "${statement}", got ${params.length}`);
    }
    for (const column of Object.keys(row)) {
      if (NOT_NULL.has(`${insert[1]}.${column}`) && (row[column] === null || row[column] === undefined)) {
        throw new Error(`fake d1: NOT NULL constraint failed: ${insert[1]}.${column}`);
      }
    }
    table.rows.push(row);
    return { rows: [], changes: 1 };
  }

  const select = new RegExp(
    `^SELECT (.+?) FROM (${IDENTIFIER})(?: WHERE (.+?))?(?: ORDER BY (.+?))?(?: LIMIT (\\d+))?$`,
    "i",
  ).exec(statement);
  if (select !== null) {
    const table = database.table(select[2] as string);
    let rows = [...table.rows];
    if (select[3] !== undefined) {
      const { conditions } = parseConditions(select[3], params, 0);
      rows = rows.filter((row) => matches(row, conditions));
    }
    if (select[4] !== undefined) {
      const order = splitList(select[4]).map((part) => {
        const [column, direction] = part.split(/\s+/);
        return { column: column as string, direction: (direction ?? "ASC").toUpperCase() };
      });
      rows.sort((left, right) => {
        for (const key of order) {
          const result = compare(left[key.column], right[key.column]);
          if (result !== 0) {
            return key.direction === "DESC" ? -result : result;
          }
        }
        return 0;
      });
    }
    if (select[5] !== undefined) {
      rows = rows.slice(0, Number(select[5]));
    }
    return { rows: rows.map((row) => ({ ...row })), changes: 0 };
  }

  const update = new RegExp(`^UPDATE (${IDENTIFIER}) SET (.+?) WHERE (.+)$`, "i").exec(statement);
  if (update !== null) {
    const table = database.table(update[1] as string);
    const assignments = splitList(update[2] as string).map((part) => {
      const match = new RegExp(`^(${IDENTIFIER})\\s*=\\s*(?:(${IDENTIFIER})\\s*\\+\\s*)?\\?$`, "i").exec(part);
      if (match === null) {
        throw new Error(`fake d1: unsupported assignment "${part}"`);
      }
      if (match[2] !== undefined && match[2] !== match[1]) {
        throw new Error(`fake d1: unsupported assignment "${part}"`);
      }
      return { column: match[1] as string, increment: match[2] !== undefined };
    });
    const { conditions, used } = parseConditions(update[3] as string, params, assignments.length);
    if (params.length !== assignments.length + used) {
      throw new Error(`fake d1: parameter count mismatch in "${statement}"`);
    }
    let changes = 0;
    for (const row of table.rows) {
      if (!matches(row, conditions)) {
        continue;
      }
      assignments.forEach(({ column, increment }, index) => {
        const value = params[index] ?? null;
        if (value === null && NOT_NULL.has(`${update[1]}.${column}`)) {
          throw new Error(`fake d1: NOT NULL constraint failed: ${update[1]}.${column}`);
        }
        row[column] = increment ? Number(row[column] ?? 0) + Number(value) : value;
      });
      changes += 1;
    }
    return { rows: [], changes };
  }

  const remove = new RegExp(`^DELETE FROM (${IDENTIFIER}) WHERE (.+)$`, "i").exec(statement);
  if (remove !== null) {
    const table = database.table(remove[1] as string);
    const { conditions } = parseConditions(remove[2] as string, params, 0);
    const before = table.rows.length;
    table.rows = table.rows.filter((row) => !matches(row, conditions));
    return { rows: [], changes: before - table.rows.length };
  }

  throw new Error(`fake d1: unsupported statement "${statement}"`);
}

/** The control database binding (`env.CONTROL_DB`). */
class ControlDatabase {
  readonly tenants = new Map<string, Row>();

  prepare(sql: string) {
    const statement = sql.replace(/\s+/g, " ").trim();
    return {
      bind: (...params: unknown[]) => this.statement(statement, params),
      ...this.statement(statement, []),
    };
  }

  private statement(statement: string, params: unknown[]) {
    return {
      all: async <T>() => {
        if (/^SELECT tenant_key, d1_database_id, d1_database_name FROM tenants$/i.test(statement)) {
          return { results: [...this.tenants.values()] as T[] };
        }
        throw new Error(`fake control: unsupported query "${statement}"`);
      },
      first: async <T>() => {
        if (/FROM tenants WHERE tenant_key = \?$/i.test(statement)) {
          return (this.tenants.get(String(params[0])) ?? null) as T | null;
        }
        return null as T | null;
      },
      run: async () => {
        const insert = /^INSERT INTO tenants .* VALUES \(([^)]*)\)$/i.exec(statement);
        if (insert !== null) {
          const key = String(params[0]);
          this.tenants.set(key, {
            tenant_key: key,
            d1_database_id: params[1],
            d1_database_name: params[2],
            schema_version: params[3],
            created_at: params[4],
          });
          return { meta: { changes: 1 } };
        }
        const remove = /^DELETE FROM tenants WHERE tenant_key = \?$/i.exec(statement);
        if (remove !== null) {
          const changed = this.tenants.delete(String(params[0])) ? 1 : 0;
          return { meta: { changes: changed } };
        }
        throw new Error(`fake control: unsupported statement "${statement}"`);
      },
    };
  }
}

interface FakeDatabaseRecord {
  id: string;
  name: string;
  database: Database;
}

/**
 * The fake Cloudflare account: D1 databases, the control binding and the
 * Vectorize indexes, plus the `fetch` stub that serves them.
 */
export class World {
  readonly control = new ControlDatabase();
  readonly databases: FakeDatabaseRecord[] = [];
  /** Vectors of the shared users index, keyed by id. */
  readonly vectors = new Map<string, number[]>();
  readonly requests: Array<{ url: string; method: string; body: unknown }> = [];
  private counter = 0;

  env(): Env {
    return {
      CONTROL_DB: this.control as unknown as D1Database,
      ENVIRONMENT: "test",
      CLOUDFLARE_ACCOUNT_ID: "account",
      CLOUDFLARE_API_TOKEN: "token",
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
      VECTORIZE_USERS_INDEX: "elek-test-votes",
    } as Env;
  }

  /** Rows of one tenant database, by table name; empty when the database is gone. */
  rows(databaseId: string, table: string): Row[] {
    const record = this.databases.find((candidate) => candidate.id === databaseId);
    return record === undefined ? [] : record.database.table(table).rows;
  }

  databaseOf(tenantKey: string): string | null {
    const tenant = this.control.tenants.get(tenantKey);
    return tenant === undefined ? null : String(tenant.d1_database_id);
  }

  /** Tables and vectors only: the tenant registry survives, so the d1 tenant cache stays valid. */
  reset(): void {
    this.databases.length = 0;
    this.vectors.clear();
    this.requests.length = 0;
  }

  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const method = (init?.method ?? "GET").toUpperCase();
    const raw = typeof init?.body === "string" ? init.body : undefined;
    const body: unknown = raw === undefined ? undefined : JSON.parse(raw);
    this.requests.push({ url, method, body });

    const parsed = new URL(url);

    // Vectorize.
    const vectorize = /\/vectorize\/v2\/indexes\/[^/]+\/([a-z_]+)$/.exec(parsed.pathname);
    if (vectorize !== null) {
      return Promise.resolve(this.vectorize(vectorize[1] as string, body));
    }

    // D1: create / delete database, then queries.
    const create = /\/accounts\/[^/]+\/d1\/database$/.exec(parsed.pathname);
    if (create !== null && method === "POST") {
      this.counter += 1;
      const id = `db-${this.counter}`;
      const name = (body as { name?: string }).name ?? id;
      this.databases.push({ id, name, database: new Database() });
      return Promise.resolve(jsonResponse({ success: true, errors: [], result: { uuid: id, name } }));
    }
    const remove = /\/accounts\/[^/]+\/d1\/database\/([^/]+)$/.exec(parsed.pathname);
    if (remove !== null && method === "DELETE") {
      const index = this.databases.findIndex((candidate) => candidate.id === remove[1]);
      if (index >= 0) {
        this.databases.splice(index, 1);
      }
      return Promise.resolve(jsonResponse({ success: true, errors: [], result: {} }));
    }
    const query = /\/accounts\/[^/]+\/d1\/database\/([^/]+)\/query$/.exec(parsed.pathname);
    if (query !== null) {
      const record = this.databases.find((candidate) => candidate.id === query[1]);
      if (record === undefined) {
        return Promise.resolve(jsonResponse({ success: false, errors: [{ message: "no such database" }] }));
      }
      const envelope = body as { sql?: string; params?: unknown[]; batch?: Array<{ sql: string; params?: unknown[] }> };
      if (Array.isArray(envelope.batch)) {
        // Schema statements of provisionTenant: tables are created lazily here.
        return Promise.resolve(jsonResponse({ success: true, errors: [], result: envelope.batch.map(() => ({ results: [], success: true })) }));
      }
      const result = execute(record.database, envelope.sql ?? "", envelope.params ?? []);
      return Promise.resolve(
        jsonResponse({
          success: true,
          errors: [],
          result: [{ results: result.rows, success: true, meta: { changes: result.changes } }],
        }),
      );
    }

    throw new Error(`fake fetch: unexpected request ${method} ${url}`);
  }

  private vectorize(action: string, body: unknown): Response {
    if (action === "get_by_ids") {
      const ids = (body as { ids?: string[] }).ids ?? [];
      const result: Array<{ id: string; values: number[] }> = [];
      for (const id of ids) {
        const values = this.vectors.get(id);
        if (values !== undefined) {
          result.push({ id, values });
        }
      }
      return jsonResponse({ success: true, errors: [], result });
    }
    if (action === "query") {
      const { vector, topK } = body as { vector?: number[]; topK?: number };
      const matches = [...this.vectors.entries()]
        .map(([id, values]) => ({ id, score: cosine(vector ?? [], values), metadata: {} }))
        .sort((left, right) => right.score - left.score)
        .slice(0, topK ?? 10);
      return jsonResponse({ success: true, errors: [], result: { matches } });
    }
    return jsonResponse({ success: true, errors: [], result: { count: 0 } });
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

function jsonResponse(value: unknown): Response {
  return new Response(JSON.stringify(value), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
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
