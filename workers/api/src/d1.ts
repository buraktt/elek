/**
 * D1 access for the API Worker.
 *
 * Two bound databases: `CONTROL_DB` (admin users and sessions, owned by the
 * admin API) and `DATA_DB` (every product table, rows keyed by `user_id`).
 * Both are normal D1 bindings, so queries run in-process with no HTTP client.
 */
import type { Env } from "./core.ts";

export type Row = Record<string, unknown>;
export type Param = string | number | null;

function prepared(database: D1Database, sql: string, params: Param[]): D1PreparedStatement {
  const statement = database.prepare(sql);
  return params.length > 0 ? statement.bind(...params) : statement;
}

export async function queryAll<T = Row>(env: Env, sql: string, params: Param[] = []): Promise<T[]> {
  const result = await prepared(env.DATA_DB, sql, params).all<T>();
  return result.results ?? [];
}

export async function queryOne<T = Row>(env: Env, sql: string, params: Param[] = []): Promise<T | null> {
  return prepared(env.DATA_DB, sql, params).first<T>();
}

export async function exec(env: Env, sql: string, params: Param[] = []): Promise<number> {
  const result = await prepared(env.DATA_DB, sql, params).run();
  return result.meta.changes ?? 0;
}

export async function controlQueryAll<T = Row>(env: Env, sql: string, params: Param[] = []): Promise<T[]> {
  const result = await prepared(env.CONTROL_DB, sql, params).all<T>();
  return result.results ?? [];
}

export async function controlQueryOne<T = Row>(env: Env, sql: string, params: Param[] = []): Promise<T | null> {
  return prepared(env.CONTROL_DB, sql, params).first<T>();
}

export async function controlExec(env: Env, sql: string, params: Param[] = []): Promise<number> {
  const result = await prepared(env.CONTROL_DB, sql, params).run();
  return result.meta.changes ?? 0;
}
