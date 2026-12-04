/**
 * `--apply`: write the plan through the D1 HTTP API.
 *
 * The registry is the source of database ids. A tenant that is not registered
 * yet has its database created through the API (name `elek-<env>-u-<tenantKey>`)
 * and gets every `migrations/d1/*_tenant*.sql` before any row is written.
 *
 * Every batch is `INSERT OR REPLACE`, so a failed run can be retried: existing
 * databases are reused, existing registry rows keep their id, and rows are
 * replaced by primary key.
 */
import { readFileSync } from "node:fs";
import { controlBatches, controlDatabaseName, tenantBatches } from "./emit.mjs";
import { splitSqlStatements } from "./sql.mjs";

const SCHEMA_BATCH_SIZE = 40;

export async function loadExistingRegistry(client, controlDatabaseId) {
  const rows = await client.queryRows(
    controlDatabaseId,
    "SELECT tenant_key, d1_database_id, d1_database_name FROM tenants",
  );
  const registry = new Map();
  for (const row of rows) {
    registry.set(String(row.tenant_key), {
      tenantKey: String(row.tenant_key),
      databaseId: String(row.d1_database_id),
      databaseName: String(row.d1_database_name),
    });
  }
  return registry;
}

/**
 * Apply a plan. Returns `{ registry, tenants }` where `registry` maps tenantKey
 * to the real database id and `tenants` lists what was created/reused.
 */
export async function applyPlan({ client, plan, tenantSchemaPaths, log = () => {} }) {
  const controlDatabaseNameValue = controlDatabaseName(plan.env);
  const databases = await client.listDatabases();
  const controlDatabaseId = databases.get(controlDatabaseNameValue);
  if (controlDatabaseId === undefined) {
    throw new Error(
      `control database ${controlDatabaseNameValue} does not exist; apply migrations/d1/0001_control.sql first (mise run db-migrate-remote)`,
    );
  }

  const registry = await loadExistingRegistry(client, controlDatabaseId);
  const tenantSchema = tenantSchemaPaths.flatMap((path) => splitSqlStatements(readFileSync(path, "utf8")));
  const applied = [];

  for (const tenant of plan.tenants.values()) {
    const known = registry.get(tenant.tenantKey);
    let databaseId = known?.databaseId;
    let created = false;
    let needsSchema = known === undefined;

    if (databaseId === undefined) {
      databaseId = databases.get(tenant.databaseName);
    }
    if (databaseId === undefined) {
      log(`creating ${tenant.databaseName}`);
      databaseId = await client.createDatabase(tenant.databaseName);
      databases.set(tenant.databaseName, databaseId);
      created = true;
    }
    if (needsSchema) {
      // A database that exists but is not in the registry may be fresh; the
      // tenant schema is idempotent, so apply it before the first row.
      for (let index = 0; index < tenantSchema.length; index += SCHEMA_BATCH_SIZE) {
        await client.query(databaseId, tenantSchema.slice(index, index + SCHEMA_BATCH_SIZE));
      }
    }

    registry.set(tenant.tenantKey, {
      tenantKey: tenant.tenantKey,
      databaseId,
      databaseName: tenant.databaseName,
    });

    const batches = tenantBatches(tenant);
    for (const batch of batches) {
      await client.query(databaseId, batch);
    }
    applied.push({
      tenantKey: tenant.tenantKey,
      databaseId,
      databaseName: tenant.databaseName,
      created,
      rows: tenant.statements.length + tenant.votes.length,
    });
  }

  const registryRowsForControl = [...plan.tenants.values()]
    .filter((tenant) => tenant.registry)
    .map((tenant) => ({
      tenant_key: tenant.tenantKey,
      d1_database_id: registry.get(tenant.tenantKey).databaseId,
      d1_database_name: tenant.databaseName,
      schema_version: plan.schemaVersion,
      created_at: tenant.registryCreatedAt,
    }));

  for (const batch of controlBatches(plan, registryRowsForControl)) {
    await client.query(controlDatabaseId, batch);
  }

  return { controlDatabaseId, registry, tenants: applied };
}
