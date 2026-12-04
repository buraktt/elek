/**
 * Tenant registry. The `tenants` table in the control database is the only
 * source of tenant database ids. Vectors are shared (one product-wide index and
 * namespace), so a tenant carries no vector namespace.
 *
 * Every isolate caches the list for TENANT_CACHE_TTL_MS. The registry changes
 * only when a user is provisioned (`mise run infra-tenant-add`), so a short TTL
 * keeps fan-out cheap without pinning a removed tenant forever.
 */
import type { Env } from "./env.ts";
import { controlQueryAll } from "./d1.ts";

export interface Tenant {
  tenantKey: string;
  databaseId: string;
  databaseName: string;
}

interface TenantRow {
  tenant_key: string;
  d1_database_id: string;
  d1_database_name: string;
}

export const TENANT_CACHE_TTL_MS = 60_000;

let cache: { tenants: Tenant[]; loadedAt: number } | null = null;

export function mapTenantRow(row: TenantRow): Tenant {
  return {
    tenantKey: String(row.tenant_key),
    databaseId: String(row.d1_database_id),
    databaseName: String(row.d1_database_name),
  };
}

/** All tenants, oldest first; the order makes merged listing output stable. */
export async function listTenants(env: Env): Promise<Tenant[]> {
  const now = Date.now();
  if (cache !== null && now - cache.loadedAt < TENANT_CACHE_TTL_MS) {
    return cache.tenants;
  }

  const rows = await controlQueryAll<TenantRow>(
    env,
    "SELECT tenant_key, d1_database_id, d1_database_name FROM tenants ORDER BY created_at ASC",
  );
  // Local dev maps every tenant to one shared database; reading it once per
  // registry row would repeat every row. Real tenants have unique database ids.
  const seen = new Set<string>();
  const tenants = rows.map(mapTenantRow).filter((tenant) => {
    if (seen.has(tenant.databaseId)) {
      return false;
    }
    seen.add(tenant.databaseId);
    return true;
  });
  cache = { tenants, loadedAt: now };
  return tenants;
}

export async function tenantByDatabaseId(env: Env, databaseId: string): Promise<Tenant | null> {
  const tenants = await listTenants(env);
  return tenants.find((tenant) => tenant.databaseId === databaseId) ?? null;
}
