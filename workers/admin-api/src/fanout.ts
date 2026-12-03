/**
 * Fan-out helpers for database-per-user.
 *
 * There is one D1 database per user. Every list endpoint reads from all of
 * them, merges the rows and then sorts/filters/paginates in memory the way the
 * single MongoDB collection did. Single-resource endpoints try the tenants
 * until one owns the row.
 *
 * A broken tenant database must not take the whole admin down, so failures are
 * logged and skipped; if every tenant fails the first error is rethrown so the
 * caller still sees a 500 instead of an empty list.
 */
import type { Env } from "./env.ts";
import { listTenants } from "./registry.ts";
import type { Tenant } from "./registry.ts";

export interface TenantLookup<T> {
  tenant: Tenant;
  value: T;
}

async function runFanOut<R>(
  env: Env,
  load: (tenant: Tenant) => Promise<R[]>,
): Promise<{ rows: R[]; tenants: Tenant[]; firstError: unknown }> {
  const tenants = await listTenants(env);
  if (tenants.length === 0) {
    return { rows: [], tenants, firstError: null };
  }

  const settled = await Promise.allSettled(tenants.map(async (tenant) => load(tenant)));
  const rows: R[] = [];
  let firstError: unknown = null;
  let successes = 0;

  settled.forEach((result, index) => {
    const tenant = tenants[index];
    if (result.status === "fulfilled") {
      successes += 1;
      rows.push(...result.value);
      return;
    }
    if (firstError === null) {
      firstError = result.reason;
    }
    console.error(
      `admin-api: tenant ${tenant?.tenantKey ?? "unknown"} failed:`,
      result.reason instanceof Error ? result.reason.message : String(result.reason),
    );
  });

  if (successes === 0 && firstError !== null) {
    throw firstError;
  }
  return { rows, tenants, firstError };
}

/** Collect rows from every tenant; `tenantKey` is not added to the rows. */
export async function fanOut<R>(env: Env, load: (tenant: Tenant) => Promise<R[]>): Promise<R[]> {
  const { rows } = await runFanOut(env, load);
  return rows;
}

/** Collect rows from every tenant together with the tenant they came from. */
export async function fanOutWithTenant<R>(
  env: Env,
  load: (tenant: Tenant) => Promise<R[]>,
): Promise<TenantLookup<R>[]> {
  const tenants = await listTenants(env);
  if (tenants.length === 0) {
    return [];
  }
  const settled = await Promise.allSettled(tenants.map(async (tenant) => load(tenant)));
  const values: TenantLookup<R>[] = [];
  let firstError: unknown = null;
  let successes = 0;

  settled.forEach((result, index) => {
    const tenant = tenants[index];
    if (tenant === undefined) {
      return;
    }
    if (result.status === "fulfilled") {
      successes += 1;
      for (const value of result.value) {
        values.push({ tenant, value });
      }
      return;
    }
    if (firstError === null) {
      firstError = result.reason;
    }
    console.error(
      `admin-api: tenant ${tenant.tenantKey} failed:`,
      result.reason instanceof Error ? result.reason.message : String(result.reason),
    );
  });

  if (successes === 0 && firstError !== null) {
    throw firstError;
  }
  return values;
}

/** First tenant that has the row. Tenants are tried in registry order. */
export async function findAcrossTenants<R>(
  env: Env,
  load: (tenant: Tenant) => Promise<R | null>,
): Promise<TenantLookup<R> | null> {
  const tenants = await listTenants(env);
  for (const tenant of tenants) {
    let value: R | null;
    try {
      value = await load(tenant);
    } catch (error) {
      console.error(
        `admin-api: tenant ${tenant.tenantKey} failed:`,
        error instanceof Error ? error.message : String(error),
      );
      continue;
    }
    if (value !== null) {
      return { tenant, value };
    }
  }
  return null;
}

/** Every tenant that owns a row with this key, for admin writes that were global before. */
export async function findAllAcrossTenants<R>(
  env: Env,
  load: (tenant: Tenant) => Promise<R[]>,
): Promise<TenantLookup<R>[]> {
  return fanOutWithTenant(env, load);
}
