/**
 * D1 access.
 *
 * A Worker binding cannot point at a database chosen at request time, so only
 * the control database is bound (`CONTROL_DB`). Tenant databases are reached
 * through the D1 HTTP API with CLOUDFLARE_ACCOUNT_ID and the
 * CLOUDFLARE_D1_API_TOKEN secret. Database ids always come from the `tenants`
 * table in the control database through `registry.ts`; nothing here guesses an
 * id.
 *
 * Rows are returned as plain objects with the snake_case column names of
 * migrations/d1/0001_tenant.sql. Callers type the row and map it to the field
 * names the admin SPA expects.
 */
import type { Env } from "./env.ts";

export type Row = Record<string, unknown>;
export type QueryParam = string | number | null;

interface D1HttpResult {
  results?: Row[];
  success?: boolean;
  meta?: {
    changes?: number;
    rows_written?: number;
    rows_read?: number;
  };
}

interface D1HttpResponse {
  success?: boolean;
  errors?: Array<{ code?: number; message?: string }>;
  result?: D1HttpResult[];
}

/**
 * `wrangler dev` cannot serve the D1 HTTP API, so with LOCAL_TENANTS=1 every
 * tenant resolves to the single TENANT_DB_LOCAL binding (`mise run db-migrate`
 * applies the tenant schema to it). Never set in prod.
 */
export const LOCAL_TENANT_DATABASE_ID = "local-tenant";

function localTenantDatabase(env: Env): D1Database | null {
  return env.LOCAL_TENANTS === "1" && env.TENANT_DB_LOCAL !== undefined ? env.TENANT_DB_LOCAL : null;
}

/** D1 HTTP endpoint for one database: POST { sql, params }. */
export function tenantQueryUrl(accountId: string, databaseId: string): string {
  return `https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${databaseId}/query`;
}

async function tenantRequest<T>(
  env: Env,
  databaseId: string,
  sql: string,
  params: QueryParam[],
  pick: (result: D1HttpResult) => T,
): Promise<T> {
  const local = localTenantDatabase(env);
  if (local !== null && databaseId === LOCAL_TENANT_DATABASE_ID) {
    const statement = local.prepare(sql);
    const bound = params.length > 0 ? statement.bind(...params) : statement;
    if (sql.trimStart().slice(0, 6).toUpperCase() === "SELECT") {
      const rows = await bound.all();
      return pick({ results: rows.results ?? [], success: true, meta: { changes: 0 } });
    }
    const written = await bound.run();
    return pick({ results: [], success: true, meta: { changes: written.meta.changes ?? 0 } });
  }
  const response = await fetch(tenantQueryUrl(env.CLOUDFLARE_ACCOUNT_ID, databaseId), {
    method: "POST",
    headers: {
      authorization: `Bearer ${env.CLOUDFLARE_D1_API_TOKEN}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({ sql, params }),
  });

  const text = await response.text();
  let body: D1HttpResponse = {};
  if (text.length > 0) {
    try {
      body = JSON.parse(text) as D1HttpResponse;
    } catch {
      throw new Error(`d1: invalid JSON response (status ${response.status})`);
    }
  }

  const firstError = body.errors?.find((error) => error.message);
  if (!response.ok || body.success === false || firstError) {
    const message = firstError?.message ?? `D1 HTTP request failed with status ${response.status}`;
    throw new Error(`d1: ${message}`);
  }

  const result = body.result?.[0];
  if (!result) {
    throw new Error("d1: empty result set in D1 HTTP response");
  }
  return pick(result);
}

export async function queryAll<T = Row>(
  env: Env,
  databaseId: string,
  sql: string,
  params: QueryParam[] = [],
): Promise<T[]> {
  return tenantRequest(env, databaseId, sql, params, (result) => (result.results ?? []) as T[]);
}

export async function queryOne<T = Row>(
  env: Env,
  databaseId: string,
  sql: string,
  params: QueryParam[] = [],
): Promise<T | null> {
  const rows = await queryAll<T>(env, databaseId, sql, params);
  return rows.length > 0 ? (rows[0] as T) : null;
}

/** Run a write; returns the number of changed rows. */
export async function exec(
  env: Env,
  databaseId: string,
  sql: string,
  params: QueryParam[] = [],
): Promise<number> {
  return tenantRequest(env, databaseId, sql, params, (result) => result.meta?.changes ?? 0);
}

export async function controlQueryAll<T = Row>(
  env: Env,
  sql: string,
  params: QueryParam[] = [],
): Promise<T[]> {
  const statement = env.CONTROL_DB.prepare(sql);
  const bound = params.length > 0 ? statement.bind(...params) : statement;
  const result = await bound.all<T>();
  return result.results ?? [];
}

export async function controlQueryOne<T = Row>(
  env: Env,
  sql: string,
  params: QueryParam[] = [],
): Promise<T | null> {
  const statement = env.CONTROL_DB.prepare(sql);
  const bound = params.length > 0 ? statement.bind(...params) : statement;
  return bound.first<T>();
}

export async function controlExec(env: Env, sql: string, params: QueryParam[] = []): Promise<number> {
  const statement = env.CONTROL_DB.prepare(sql);
  const bound = params.length > 0 ? statement.bind(...params) : statement;
  const result = await bound.run();
  return result.meta.changes ?? 0;
}
