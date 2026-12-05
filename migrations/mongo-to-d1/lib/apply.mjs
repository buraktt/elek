/**
 * `--apply`: write the plan through the D1 HTTP API.
 *
 * The data and control databases must already exist and carry their schema
 * (`mise run db-migrate-remote`). Every batch is `INSERT OR REPLACE`, so a
 * failed run can be retried: rows are replaced by primary key.
 */
import { controlBatches, controlDatabaseName, dataBatches, dataDatabaseName } from "./emit.mjs";

export async function applyPlan({ client, plan, log = () => {} }) {
  const dataName = dataDatabaseName(plan.env);
  const controlName = controlDatabaseName(plan.env);
  const databases = await client.listDatabases();
  const dataId = databases.get(dataName);
  const controlId = databases.get(controlName);
  if (dataId === undefined) {
    throw new Error(`data database ${dataName} does not exist; create it and apply migrations/d1/NNNN_data*.sql first`);
  }
  if (controlId === undefined) {
    throw new Error(`control database ${controlName} does not exist; apply migrations/d1/NNNN_control*.sql first`);
  }

  for (const batch of dataBatches(plan)) {
    await client.query(dataId, batch);
  }
  log(`${dataName}: ${plan.data.statements.length + plan.data.votes.length} rows`);

  for (const batch of controlBatches(plan)) {
    await client.query(controlId, batch);
  }
  log(`${controlName}: ${plan.control.statements.length} rows`);

  return { dataDatabaseId: dataId, controlDatabaseId: controlId };
}
