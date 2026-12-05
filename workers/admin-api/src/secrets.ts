/**
 * Runtime secrets of the admin API from the account Secrets Store.
 *
 * wrangler binds each secret (`secrets_store_secrets`); every request reads them
 * with `get()`, so a rotated value applies to the next request with no redeploy.
 * SESSION_SECRET is required and fails the request when the store cannot answer.
 * The Qdrant values resolve to undefined when the store has no value; the Qdrant
 * client then fails with a configuration error.
 */
import type { Bindings, Env, Secrets, Vars } from "./env.ts";

// The store rejects empty values, so scripts/secrets-store-sync.sh writes this
// sentinel for a secret whose file is still empty. A bound secret must exist
// before wrangler deploys, so the sentinel keeps the binding valid while the
// code keeps treating the value as unset.
const UNSET = "unset";

async function optional(name: string, binding: SecretsStoreSecret): Promise<string | undefined> {
  try {
    const value = await binding.get();
    return value === UNSET ? undefined : value;
  } catch (error) {
    console.warn(`Secrets Store: ${name} is not set`, error);
    return undefined;
  }
}

async function readSecrets(bindings: Bindings): Promise<Secrets> {
  const [SESSION_SECRET, QDRANT_HOSTNAME, QDRANT_API_KEY] = await Promise.all([
    bindings.SESSION_SECRET.get(),
    optional("QDRANT_HOSTNAME", bindings.QDRANT_HOSTNAME),
    optional("QDRANT_API_KEY", bindings.QDRANT_API_KEY),
  ]);
  return { SESSION_SECRET, QDRANT_HOSTNAME, QDRANT_API_KEY };
}

/** Resolve the request's Env: vars as wrangler set them, secrets read from the store. */
export async function resolveEnv(bindings: Bindings): Promise<Env> {
  const vars: Vars = bindings;
  return { ...vars, ...(await readSecrets(bindings)) };
}
