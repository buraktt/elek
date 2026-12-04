/**
 * The small Cloudflare D1 HTTP API client `--apply` needs.
 *
 * Endpoints (bearer CLOUDFLARE_API_TOKEN, account from CLOUDFLARE_ACCOUNT_ID):
 *   GET  /accounts/{account}/d1/database?page=&per_page=
 *   POST /accounts/{account}/d1/database                 { name }
 *   POST /accounts/{account}/d1/database/{id}/query       { sql } or { batch: [{ sql }] }
 *
 * No Worker code is imported: this tool runs on a laptop, not in Cloudflare.
 */
const API_BASE = "https://api.cloudflare.com/client/v4";

export class D1ApiError extends Error {
  constructor(message, details) {
    super(message);
    this.name = "D1ApiError";
    this.details = details;
  }
}

export function createD1Client({ accountId, token, fetchImpl = globalThis.fetch }) {
  async function request(method, path, body) {
    const response = await fetchImpl(`${API_BASE}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(120_000),
    });
    const text = await response.text();
    let payload;
    try {
      payload = text.length === 0 ? null : JSON.parse(text);
    } catch {
      throw new D1ApiError(`Cloudflare API ${method} ${path} returned non-JSON (HTTP ${response.status})`, text.slice(0, 500));
    }
    if (!response.ok || payload?.success === false) {
      const errors = payload?.errors ?? [];
      const message = errors.map((error) => error.message ?? JSON.stringify(error)).join("; ");
      throw new D1ApiError(
        `Cloudflare API ${method} ${path} failed (HTTP ${response.status})${message.length > 0 ? `: ${message}` : ""}`,
        payload,
      );
    }
    return payload;
  }

  async function listDatabases() {
    const databases = new Map();
    let page = 1;
    for (;;) {
      const payload = await request("GET", `/accounts/${accountId}/d1/database?page=${page}&per_page=100`);
      const results = Array.isArray(payload?.result) ? payload.result : [];
      for (const database of results) {
        const id = database.uuid ?? database.id;
        if (id !== undefined && database.name !== undefined) {
          databases.set(String(database.name), String(id));
        }
      }
      const totalPages = payload?.result_info?.total_pages;
      const lastPage = totalPages !== undefined && page >= Number(totalPages);
      if (lastPage || results.length === 0 || (totalPages === undefined && results.length < 100)) {
        break;
      }
      page += 1;
    }
    return databases;
  }

  async function findDatabaseId(name) {
    return (await listDatabases()).get(name);
  }

  async function createDatabase(name) {
    const payload = await request("POST", `/accounts/${accountId}/d1/database`, { name });
    const id = payload?.result?.uuid ?? payload?.result?.id;
    if (id === undefined) {
      throw new D1ApiError(`Cloudflare API created ${name} without returning a database id`, payload);
    }
    return String(id);
  }

  /** Run one statement and return its rows (used for the registry read). */
  async function queryRows(databaseId, sql) {
    const payload = await request("POST", `/accounts/${accountId}/d1/database/${databaseId}/query`, { sql });
    const first = Array.isArray(payload?.result) ? payload.result[0] : undefined;
    if (first?.success === false) {
      throw new D1ApiError(
        `D1 query failed on ${databaseId}: ${first.error ?? first.message ?? "unknown error"}`,
        first,
      );
    }
    return Array.isArray(first?.results) ? first.results : [];
  }

  async function query(databaseId, statements) {
    if (statements.length === 0) {
      return;
    }
    const body =
      statements.length === 1
        ? { sql: statements[0] }
        : { batch: statements.map((sql) => ({ sql })) };
    const payload = await request("POST", `/accounts/${accountId}/d1/database/${databaseId}/query`, body);
    const results = Array.isArray(payload?.result) ? payload.result : [];
    for (const result of results) {
      if (result?.success === false) {
        throw new D1ApiError(
          `D1 query failed on ${databaseId}: ${result.error ?? result.message ?? "unknown error"}`,
          result,
        );
      }
    }
  }

  return { listDatabases, findDatabaseId, createDatabase, query, queryRows };
}
