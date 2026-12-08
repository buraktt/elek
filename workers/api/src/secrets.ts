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

/** Why an optional secret came back unset, by secret name. Never holds a value. */
type Problems = Record<string, string>;

async function optional(
  name: string,
  binding: SecretsStoreSecret | undefined,
  problems: Problems,
): Promise<string | undefined> {
  if (binding === undefined) {
    problems[name] = "no Secrets Store binding in this deployment";
    return undefined;
  }
  try {
    const value = await binding.get();
    if (value === UNSET) {
      problems[name] = `the store holds the "${UNSET}" placeholder`;
      return undefined;
    }
    if (value === null || value === undefined || value.length === 0) {
      problems[name] = "the store returned an empty value";
      return undefined;
    }
    return value;
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    problems[name] = `reading the store failed: ${reason}`;
    console.warn(`Secrets Store: ${name} is not set`, error);
    return undefined;
  }
}

async function readSecrets(bindings: Bindings, problems: Problems): Promise<Secrets> {
  const [
    JWT_PRIVATE_KEY,
    JWT_PUBLIC_KEY,
    GOOGLE_CLIENT_ID,
    APPLE_CLIENT_ID,
    APPLE_TEAM_ID,
    APPLE_KEY_ID,
    APPLE_PRIVATE_KEY,
    S3_ACCESS_KEY_ID,
    S3_SECRET_ACCESS_KEY,
    FCM_SERVICE_ACCOUNT_JSON,
    MAILJET_API_KEY,
    MAILJET_API_SECRET,
    MAILJET_DEFAULT_FROM_EMAIL,
    MAILJET_DEFAULT_FROM_NAME,
  ] = await Promise.all([
    bindings.JWT_PRIVATE_KEY.get(),
    bindings.JWT_PUBLIC_KEY.get(),
    optional("GOOGLE_CLIENT_ID", bindings.GOOGLE_CLIENT_ID, problems),
    optional("APPLE_CLIENT_ID", bindings.APPLE_CLIENT_ID, problems),
    optional("APPLE_TEAM_ID", bindings.APPLE_TEAM_ID, problems),
    optional("APPLE_KEY_ID", bindings.APPLE_KEY_ID, problems),
    optional("APPLE_PRIVATE_KEY", bindings.APPLE_PRIVATE_KEY, problems),
    optional("S3_ACCESS_KEY_ID", bindings.S3_ACCESS_KEY_ID, problems),
    optional("S3_SECRET_ACCESS_KEY", bindings.S3_SECRET_ACCESS_KEY, problems),
    optional("FCM_SERVICE_ACCOUNT_JSON", bindings.FCM_SERVICE_ACCOUNT_JSON, problems),
    optional("MAILJET_API_KEY", bindings.MAILJET_API_KEY, problems),
    optional("MAILJET_API_SECRET", bindings.MAILJET_API_SECRET, problems),
    optional("MAILJET_DEFAULT_FROM_EMAIL", bindings.MAILJET_DEFAULT_FROM_EMAIL, problems),
    optional("MAILJET_DEFAULT_FROM_NAME", bindings.MAILJET_DEFAULT_FROM_NAME, problems),
  ]);
  return {
    JWT_PRIVATE_KEY,
    JWT_PUBLIC_KEY,
    GOOGLE_CLIENT_ID,
    APPLE_CLIENT_ID,
    APPLE_TEAM_ID,
    APPLE_KEY_ID,
    APPLE_PRIVATE_KEY,
    S3_ACCESS_KEY_ID,
    S3_SECRET_ACCESS_KEY,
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
  const problems: Problems = {};
  const secrets = await readSecrets(bindings, problems);
  return { ...vars, ...secrets, SECRET_PROBLEMS: problems };
}
