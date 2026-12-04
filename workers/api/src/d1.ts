/**
 * D1 access for the API Worker.
 *
 * One D1 database per user: the control database `elek-<env>-control` holds the
 * `tenants` registry, and every user's rows live in `elek-<env>-u-<userId>`.
 * A Worker binding cannot point at a database chosen at request time, so tenant
 * databases are reached over the D1 HTTP API with a scoped token; only the
 * control database is bound.
 *
 * Tenant databases are provisioned lazily at registration: `POST
 * /accounts/{account}/d1/database` creates the database, the tenant schema
 * (migrations/d1/0001_tenant.sql) is applied in one batch, and the registry row
 * is written. Nothing here guesses a database id.
 */
import type { Env } from "./core.ts";
import { ApiError } from "./core.ts";
import { TENANT_SCHEMA } from "./schema.ts";

export type Row = Record<string, unknown>;
export type Param = string | number | null;

export interface Tenant {
  tenantKey: string;
  databaseId: string;
  databaseName: string;
}

interface D1Result {
  results?: Row[];
  success?: boolean;
  meta?: { changes?: number };
}

interface D1Envelope {
  success?: boolean;
  errors?: Array<{ message?: string }>;
  result?: D1Result[];
}

const CLOUDFLARE_API = "https://api.cloudflare.com/client/v4";

/**
 * `wrangler dev` cannot serve the D1 HTTP API, so in local development every
 * tenant resolves to the single TENANT_DB_LOCAL binding. Set LOCAL_TENANTS=1 and
 * apply migrations/d1/0001_tenant.sql to that database (`mise run db-migrate`).
 */
export const LOCAL_TENANT_DATABASE_ID = "local-tenant";

function localTenantDatabase(env: Env): D1Database | null {
  return env.LOCAL_TENANTS === "1" && env.TENANT_DB_LOCAL !== undefined ? env.TENANT_DB_LOCAL : null;
}

function databaseUrl(accountId: string, databaseId: string): string {
  return `${CLOUDFLARE_API}/accounts/${accountId}/d1/database/${databaseId}/query`;
}

async function cloudflare(
  env: Env,
  method: string,
  path: string,
  body?: unknown,
): Promise<unknown> {
  const response = await fetch(`${CLOUDFLARE_API}${path}`, {
    method,
    headers: {
      authorization: `Bearer ${env.CLOUDFLARE_API_TOKEN}`,
      "content-type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  let parsed: { success?: boolean; errors?: Array<{ message?: string }>; result?: unknown } = {};
  try {
    parsed = text.length > 0 ? JSON.parse(text) : {};
  } catch {
    throw new ApiError(502, `cloudflare: invalid JSON response (${response.status})`);
  }
  if (!response.ok || parsed.success === false) {
    const message = parsed.errors?.find((error) => error.message)?.message ?? `status ${response.status}`;
    throw new ApiError(502, `cloudflare: ${message}`);
  }
  return parsed.result;
}

async function d1Request<T>(
  env: Env,
  databaseId: string,
  body: unknown,
  pick: (envelope: D1Envelope) => T,
): Promise<T> {
  const response = await fetch(databaseUrl(env.CLOUDFLARE_ACCOUNT_ID, databaseId), {
    method: "POST",
    headers: {
      authorization: `Bearer ${env.CLOUDFLARE_API_TOKEN}`,
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const text = await response.text();
  let envelope: D1Envelope = {};
  try {
    envelope = text.length > 0 ? (JSON.parse(text) as D1Envelope) : {};
  } catch {
    throw new ApiError(502, `d1: invalid JSON response (${response.status})`);
  }
  const message = envelope.errors?.find((error) => error.message)?.message;
  if (!response.ok || envelope.success === false || message !== undefined) {
    throw new ApiError(502, `d1: ${message ?? `status ${response.status}`}`);
  }
  return pick(envelope);
}

export async function queryAll<T = Row>(
  env: Env,
  databaseId: string,
  sql: string,
  params: Param[] = [],
): Promise<T[]> {
  const local = localTenantDatabase(env);
  if (local !== null && databaseId === LOCAL_TENANT_DATABASE_ID) {
    const statement = local.prepare(sql);
    const result = await (params.length > 0 ? statement.bind(...params) : statement).all<T>();
    return result.results ?? [];
  }
  return d1Request(env, databaseId, { sql, params }, (envelope) => (envelope.result?.[0]?.results ?? []) as T[]);
}

export async function queryOne<T = Row>(
  env: Env,
  databaseId: string,
  sql: string,
  params: Param[] = [],
): Promise<T | null> {
  const rows = await queryAll<T>(env, databaseId, sql, params);
  return rows.length > 0 ? (rows[0] as T) : null;
}

export async function exec(env: Env, databaseId: string, sql: string, params: Param[] = []): Promise<number> {
  const local = localTenantDatabase(env);
  if (local !== null && databaseId === LOCAL_TENANT_DATABASE_ID) {
    const statement = local.prepare(sql);
    const result = await (params.length > 0 ? statement.bind(...params) : statement).run();
    return result.meta.changes ?? 0;
  }
  return d1Request(env, databaseId, { sql, params }, (envelope) => envelope.result?.[0]?.meta?.changes ?? 0);
}

export async function controlQueryAll<T = Row>(env: Env, sql: string, params: Param[] = []): Promise<T[]> {
  const statement = env.CONTROL_DB.prepare(sql);
  const result = await (params.length > 0 ? statement.bind(...params) : statement).all<T>();
  return result.results ?? [];
}

export async function controlQueryOne<T = Row>(env: Env, sql: string, params: Param[] = []): Promise<T | null> {
  const statement = env.CONTROL_DB.prepare(sql);
  return (params.length > 0 ? statement.bind(...params) : statement).first<T>();
}

export async function controlExec(env: Env, sql: string, params: Param[] = []): Promise<number> {
  const statement = env.CONTROL_DB.prepare(sql);
  const result = await (params.length > 0 ? statement.bind(...params) : statement).run();
  return result.meta.changes ?? 0;
}

// --- tenant registry -------------------------------------------------------

const TENANT_CACHE_TTL_MS = 60_000;
let tenantCache: { tenants: Map<string, Tenant>; loadedAt: number } | null = null;

interface TenantRow {
  tenant_key: string;
  d1_database_id: string;
  d1_database_name: string;
}

export async function listTenants(env: Env): Promise<Map<string, Tenant>> {
  const now = Date.now();
  if (tenantCache !== null && now - tenantCache.loadedAt < TENANT_CACHE_TTL_MS) {
    return tenantCache.tenants;
  }
  const rows = await controlQueryAll<TenantRow>(
    env,
    "SELECT tenant_key, d1_database_id, d1_database_name FROM tenants",
  );
  const tenants = new Map<string, Tenant>();
  for (const row of rows) {
    tenants.set(String(row.tenant_key), {
      tenantKey: String(row.tenant_key),
      databaseId: String(row.d1_database_id),
      databaseName: String(row.d1_database_name),
    });
  }
  tenantCache = { tenants, loadedAt: now };
  return tenants;
}

export async function tenantOf(env: Env, tenantKey: string): Promise<Tenant | null> {
  return (await listTenants(env)).get(tenantKey) ?? null;
}

export function tenantDatabaseName(env: Env, tenantKey: string): string {
  return `elek-${env.ENVIRONMENT}-u-${tenantKey.toLowerCase()}`;
}

/**
 * Create the tenant's database and schema, then register it. Idempotent: a
 * registration retry finds the row and returns it.
 */
export async function provisionTenant(env: Env, tenantKey: string): Promise<Tenant> {
  const existing = await tenantOf(env, tenantKey);
  if (existing !== null) {
    return existing;
  }

  const databaseName = tenantDatabaseName(env, tenantKey);
  const local = localTenantDatabase(env);
  if (local !== null) {
    // The shared local database already has the tenant schema (`db-migrate`).
    await controlExec(
      env,
      "INSERT INTO tenants (tenant_key, d1_database_id, d1_database_name, schema_version, created_at) VALUES (?, ?, ?, ?, ?)",
      [tenantKey, LOCAL_TENANT_DATABASE_ID, databaseName, TENANT_SCHEMA.length, Date.now()],
    );
    tenantCache = null;
    return { tenantKey, databaseId: LOCAL_TENANT_DATABASE_ID, databaseName };
  }
  const created = (await cloudflare(env, "POST", `/accounts/${env.CLOUDFLARE_ACCOUNT_ID}/d1/database`, {
    name: databaseName,
  })) as { uuid?: string; id?: string } | null;
  const databaseId = created?.uuid ?? created?.id;
  if (databaseId === undefined) {
    throw new ApiError(502, "cloudflare: D1 database creation returned no id");
  }

  await d1Request(
    env,
    databaseId,
    { batch: TENANT_SCHEMA.map((sql) => ({ sql, params: [] })) },
    () => undefined,
  );

  await controlExec(
    env,
    "INSERT INTO tenants (tenant_key, d1_database_id, d1_database_name, schema_version, created_at) VALUES (?, ?, ?, ?, ?)",
    [tenantKey, databaseId, databaseName, TENANT_SCHEMA.length, Date.now()],
  );

  tenantCache = null;
  return { tenantKey, databaseId, databaseName };
}

/** Drop a tenant database and its registry row (account deletion). */
export async function deleteTenant(env: Env, tenantKey: string): Promise<void> {
  const tenant = await tenantOf(env, tenantKey);
  if (tenant === null) {
    return;
  }
  if (tenant.databaseId !== LOCAL_TENANT_DATABASE_ID) {
    await cloudflare(env, "DELETE", `/accounts/${env.CLOUDFLARE_ACCOUNT_ID}/d1/database/${tenant.databaseId}`);
  }
  await controlExec(env, "DELETE FROM tenants WHERE tenant_key = ?", [tenantKey]);
  tenantCache = null;
}

/** The tenant database of an authenticated user; 404 when the user was never provisioned. */
export async function tenantDatabaseOf(env: Env, userId: string): Promise<string> {
  const tenant = await tenantOf(env, userId);
  if (tenant === null) {
    throw new ApiError(404, "User not found");
  }
  return tenant.databaseId;
}

// --- fan-out ---------------------------------------------------------------
//
// There is one database per user, so anything that spans users (a feed, a chat
// participant list, "who is this user id") queries every tenant database and
// merges in the Worker. `fanout` runs the queries in parallel and flattens the
// results; `fanoutFirst` stops at the first tenant that answers.

export async function fanout<T>(
  env: Env,
  query: (databaseId: string, tenantKey: string) => Promise<T[]>,
): Promise<T[]> {
  const tenants = [...(await listTenants(env)).values()];
  const results = await Promise.all(
    tenants.map(async (tenant) => {
      try {
        return await query(tenant.databaseId, tenant.tenantKey);
      } catch {
        // A tenant database that is mid-provisioning must not fail the request.
        return [] as T[];
      }
    }),
  );
  return results.flat();
}

export async function fanoutFirst<T>(
  env: Env,
  query: (databaseId: string, tenantKey: string) => Promise<T | null>,
): Promise<T | null> {
  const tenants = [...(await listTenants(env)).values()];
  const results = await Promise.all(
    tenants.map(async (tenant) => {
      try {
        return await query(tenant.databaseId, tenant.tenantKey);
      } catch {
        return null;
      }
    }),
  );
  return results.find((result) => result !== null) ?? null;
}
