/**
 * The `identities` collection: one row per (provider, identity value) pair, and
 * the pair is unique inside a tenant database (migrations/d1/0001_tenant.sql).
 *
 * The Go/Mongo code had a single `identities` collection for the whole product,
 * so a login looked one document up by the identity value. Here the rows live
 * in the *user's* database — the only place a tenant owns its identities — so
 * finding an identity by email or by a Google/Apple subject means asking every
 * tenant database and taking the first hit (`fanoutFirst`).
 *
 * That is O(tenants) D1 HTTP requests per login. It is the price of one database
 * per user; the fix (a control-plane `(provider, identity) -> tenant` index
 * written at registration) is out of scope here and would need a control schema
 * change. Registration and login are the only endpoints that pay for it.
 */
import type { Env } from "../core.ts";
import { ksuid, nowMillis } from "../core.ts";
import { exec, fanoutFirst, queryAll, queryOne } from "../d1.ts";
import { identityFromRow, type Identity } from "../rows.ts";

/** The providers of pkg/model/identity.go. */
export const PROVIDER = {
  email: "email",
  google: "google",
  apple: "apple",
} as const;

export type Provider = (typeof PROVIDER)[keyof typeof PROVIDER];

const COLUMNS = "id, provider, identity, user_id, password, data, created_at, updated_at";

/**
 * The Mongo implementation queried `{identity: value}` and relied on a unique
 * index; the tenant schema makes the pair unique instead, so the same value may
 * exist for two providers. The oldest row wins, which is what the Mongo index
 * order returned.
 */
const SELECT_BY_VALUE = `SELECT ${COLUMNS} FROM identities WHERE identity = ? ORDER BY created_at ASC, id ASC LIMIT 1`;
const SELECT_BY_ID = `SELECT ${COLUMNS} FROM identities WHERE id = ? LIMIT 1`;
const SELECT_BY_USER = `SELECT ${COLUMNS} FROM identities WHERE user_id = ? ORDER BY created_at ASC, id ASC`;
const INSERT = `INSERT INTO identities (${COLUMNS}) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;

export interface NewIdentity {
  /** Generated when omitted (the Go service made a ksuid). */
  id?: string;
  provider: Provider;
  /** The email address, Google subject or Apple subject. */
  identity: string;
  /** The owning user id; also the tenant key of the database the row lives in. */
  user: string;
  password?: string;
  data?: Record<string, unknown>;
}

/** Identity data is free-form JSON text; an empty map is the `{}` column default. */
function encodeData(data: Record<string, unknown> | undefined): string {
  if (data === undefined || Object.keys(data).length === 0) {
    return "{}";
  }
  return JSON.stringify(data);
}

/**
 * Insert one identity. A duplicate (provider, identity) pair in the same tenant
 * database surfaces as the D1 constraint error, like the Mongo unique index.
 */
export async function createIdentity(env: Env, databaseId: string, input: NewIdentity): Promise<Identity> {
  const id = input.id ?? ksuid();
  const now = nowMillis();
  const password = input.password ?? "";
  const data = input.data ?? {};
  await exec(env, databaseId, INSERT, [
    id,
    input.provider,
    input.identity,
    input.user,
    password,
    encodeData(data),
    now,
    now,
  ]);
  return {
    id,
    provider: input.provider,
    identity: input.identity,
    user: input.user,
    password,
    ...(Object.keys(data).length > 0 ? { data } : {}),
  };
}

/** The identity with that value inside one tenant database, or null. */
export async function findIdentity(
  env: Env,
  databaseId: string,
  identityValue: string,
): Promise<Identity | null> {
  const row = await queryOne(env, databaseId, SELECT_BY_VALUE, [identityValue]);
  return row === null ? null : identityFromRow(row);
}

/** One identity by its own id (used by the Apple re-login branch in the Go code). */
export async function findIdentityById(
  env: Env,
  databaseId: string,
  id: string,
): Promise<Identity | null> {
  const row = await queryOne(env, databaseId, SELECT_BY_ID, [id]);
  return row === null ? null : identityFromRow(row);
}

/** Every identity of one user, oldest first. */
export async function findIdentitiesByUser(
  env: Env,
  databaseId: string,
  userId: string,
): Promise<Identity[]> {
  const rows = await queryAll(env, databaseId, SELECT_BY_USER, [userId]);
  return rows.map((row) => identityFromRow(row));
}

/** The tenant database that holds the identity, plus the identity itself. */
export interface LocatedIdentity {
  tenantKey: string;
  databaseId: string;
  identity: Identity;
}

/**
 * Look an identity value up across every tenant database and answer the first
 * hit. The row lives in the owner's database, so the caller gets the database id
 * it needs for the following read/write without a second registry lookup.
 *
 * Cost: one D1 query per tenant (see the module comment).
 */
export async function findIdentityAcrossTenants(
  env: Env,
  identityValue: string,
): Promise<LocatedIdentity | null> {
  return fanoutFirst(env, async (databaseId, tenantKey) => {
    const identity = await findIdentity(env, databaseId, identityValue);
    return identity === null ? null : { tenantKey, databaseId, identity };
  });
}
