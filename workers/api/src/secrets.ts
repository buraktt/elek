/**
 * Runtime secrets from the account Secrets Store.
 *
 * wrangler binds each secret (`secrets_store_secrets`); every request reads them
 * with `get()`, so a rotated value applies to the next request with no redeploy.
 * JWT keys are required and fail the request when the store cannot answer. Every
 * other secret resolves to undefined when the store has no value, and the code
 * that needs it answers 503 (see `configured()` in core.ts).
 */
import type { Bindings, Env, Secrets, Vars } from "./core.ts";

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
  const [
    JWT_PRIVATE_KEY,
    JWT_PUBLIC_KEY,
    CLOUDFLARE_API_TOKEN,
    GOOGLE_CLIENT_ID,
    APPLE_CLIENT_ID,
    S3_ACCESS_KEY_ID,
    S3_SECRET_ACCESS_KEY,
    EMBEDDINGS_URL,
    EMBEDDINGS_MODEL,
    FCM_SERVICE_ACCOUNT_JSON,
    MAILJET_API_KEY,
    MAILJET_API_SECRET,
    MAILJET_DEFAULT_FROM_EMAIL,
    MAILJET_DEFAULT_FROM_NAME,
  ] = await Promise.all([
    bindings.JWT_PRIVATE_KEY.get(),
    bindings.JWT_PUBLIC_KEY.get(),
    optional("CLOUDFLARE_API_TOKEN", bindings.CLOUDFLARE_API_TOKEN),
    optional("GOOGLE_CLIENT_ID", bindings.GOOGLE_CLIENT_ID),
    optional("APPLE_CLIENT_ID", bindings.APPLE_CLIENT_ID),
    optional("S3_ACCESS_KEY_ID", bindings.S3_ACCESS_KEY_ID),
    optional("S3_SECRET_ACCESS_KEY", bindings.S3_SECRET_ACCESS_KEY),
    optional("EMBEDDINGS_URL", bindings.EMBEDDINGS_URL),
    optional("EMBEDDINGS_MODEL", bindings.EMBEDDINGS_MODEL),
    optional("FCM_SERVICE_ACCOUNT_JSON", bindings.FCM_SERVICE_ACCOUNT_JSON),
    optional("MAILJET_API_KEY", bindings.MAILJET_API_KEY),
    optional("MAILJET_API_SECRET", bindings.MAILJET_API_SECRET),
    optional("MAILJET_DEFAULT_FROM_EMAIL", bindings.MAILJET_DEFAULT_FROM_EMAIL),
    optional("MAILJET_DEFAULT_FROM_NAME", bindings.MAILJET_DEFAULT_FROM_NAME),
  ]);
  return {
    JWT_PRIVATE_KEY,
    JWT_PUBLIC_KEY,
    CLOUDFLARE_API_TOKEN,
    GOOGLE_CLIENT_ID,
    APPLE_CLIENT_ID,
    S3_ACCESS_KEY_ID,
    S3_SECRET_ACCESS_KEY,
    EMBEDDINGS_URL,
    EMBEDDINGS_MODEL,
    FCM_SERVICE_ACCOUNT_JSON,
    MAILJET_API_KEY,
    MAILJET_API_SECRET,
    MAILJET_DEFAULT_FROM_EMAIL,
    MAILJET_DEFAULT_FROM_NAME,
  };
}

/** Resolve the request's Env: vars as wrangler set them, secrets read from the store. */
export async function resolveEnv(bindings: Bindings): Promise<Env> {
  const vars: Vars = bindings;
  return { ...vars, ...(await readSecrets(bindings)) };
}
