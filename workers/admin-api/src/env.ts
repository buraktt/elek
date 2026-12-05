/**
 * Bindings, vars and secrets of the admin API Worker.
 *
 * Plain vars come from `wrangler.jsonc`. Secrets come from the account Secrets
 * Store, bound per environment (`secrets_store_secrets`) and read on every
 * request by `resolveEnv` (secrets.ts).
 */

/** Plain vars and D1 bindings. */
export interface Vars {
  /** Control-plane D1 database (`elek-<env>-control`). */
  CONTROL_DB: D1Database;
  /** Per-environment data database (`elek-<env>-data`); every product table lives here. */
  DATA_DB: D1Database;
  /** Vectorize index `elek-<env>-questions`: one vector per question, id = question id. */
  VECTORIZE_QUESTIONS: Vectorize;
  /** Free-form environment tag, for logs only. */
  ENVIRONMENT?: string;
}

/** Secrets from the account Secrets Store. */
export interface Secrets {
  /** HMAC-SHA256 key that signs the `session` cookie. Required. */
  SESSION_SECRET: string;
  /** OpenRouter API key for question embeddings (`baai/bge-m3`). Unset: saving a question's text fails. */
  OPENROUTER_API_KEY?: string;
}

/** The environment the handlers read: vars plus resolved secrets. */
export type Env = Vars & Secrets;

/** What wrangler passes to fetch(): secrets are Secrets Store bindings. */
export type Bindings = Vars & { [K in keyof Secrets]-?: SecretsStoreSecret };
