/**
 * The `identities` table: one row per (provider, identity value) pair. The pair is
 * unique (migrations/d1/0001_data.sql), so a value may exist once per provider.
 *
 * A login looks an identity up by its value (email address, Google subject or
 * Apple subject) with one query against the data database.
 */
import type { Env } from "../core.ts";
import { ksuid, nowMillis } from "../core.ts";
import { exec, queryAll, queryOne } from "../d1.ts";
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
 * index; the pair is unique here instead, so the same value may exist for two
 * providers. The oldest row wins, which is what the Mongo index order returned.
 */
const SELECT_BY_VALUE = `SELECT ${COLUMNS} FROM identities WHERE identity = ? ORDER BY created_at ASC, id ASC LIMIT 1`;
const SELECT_BY_ID = `SELECT ${COLUMNS} FROM identities WHERE id = ? LIMIT 1`;
const SELECT_BY_USER = `SELECT ${COLUMNS} FROM identities WHERE user_id = ? ORDER BY created_at ASC, id ASC`;
/**
 * An identity that carries the address: a legacy email identity (its value) or a
 * social identity (the ID token claims in `data`). The address is compared in
 * lower case, because providers differ in the case they return.
 */
const SELECT_BY_EMAIL = `SELECT ${COLUMNS} FROM identities WHERE (provider = 'email' AND lower(identity) = ?1) OR (json_valid(data) AND lower(json_extract(data, '$.email')) = ?1) ORDER BY created_at ASC, id ASC LIMIT 1`;
const INSERT = `INSERT INTO identities (${COLUMNS}) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;

export interface NewIdentity {
  /** Generated when omitted (the Go service made a ksuid). */
  id?: string;
  provider: Provider;
  /** The email address, Google subject or Apple subject. */
  identity: string;
  /** The owning user id. */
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

/** Insert one identity. A duplicate (provider, identity) pair surfaces as the D1 constraint error. */
export async function createIdentity(env: Env, input: NewIdentity): Promise<Identity> {
  const id = input.id ?? ksuid();
  const now = nowMillis();
  const password = input.password ?? "";
  const data = input.data ?? {};
  await exec(env, INSERT, [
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

/** The identity with that value, or null (a miss is not an error). */
export async function findIdentity(env: Env, identityValue: string): Promise<Identity | null> {
  const row = await queryOne(env, SELECT_BY_VALUE, [identityValue]);
  return row === null ? null : identityFromRow(row);
}

/** The oldest identity that belongs to an email address (any provider), or null. */
export async function findIdentityByEmail(env: Env, email: string): Promise<Identity | null> {
  const row = await queryOne(env, SELECT_BY_EMAIL, [email.trim().toLowerCase()]);
  return row === null ? null : identityFromRow(row);
}

/** One identity by its own id (used by the Apple re-login branch in the Go code). */
export async function findIdentityById(env: Env, id: string): Promise<Identity | null> {
  const row = await queryOne(env, SELECT_BY_ID, [id]);
  return row === null ? null : identityFromRow(row);
}

/** Every identity of one user, oldest first. */
export async function findIdentitiesByUser(env: Env, userId: string): Promise<Identity[]> {
  const rows = await queryAll(env, SELECT_BY_USER, [userId]);
  return rows.map((row) => identityFromRow(row));
}

/**
 * Merge `patch` into the identity's `data` JSON and bump `updated_at`. Answers the
 * number of rows changed (0 when the identity does not exist).
 */
export async function mergeIdentityData(env: Env, id: string, patch: Record<string, unknown>): Promise<number> {
  const current = await findIdentityById(env, id);
  if (current === null) {
    return 0;
  }
  return exec(env, "UPDATE identities SET data = ?, updated_at = ? WHERE id = ?", [
    encodeData({ ...(current.data ?? {}), ...patch }),
    nowMillis(),
    id,
  ]);
}
