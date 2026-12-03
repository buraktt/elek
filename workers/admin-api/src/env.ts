/**
 * Bindings and vars of the admin API Worker.
 *
 * Secrets are declared in `infra/variables.tf` (OpenTofu) and put on the Worker
 * with `wrangler secret put`; plain vars come from `wrangler.jsonc`.
 */
export interface Env {
  /** Control-plane D1 database (`elek-<env>-control`). */
  CONTROL_DB: D1Database;
  /** Cloudflare account that owns the tenant D1 databases and the Vectorize indexes. */
  CLOUDFLARE_ACCOUNT_ID: string;
  /** D1 Read + D1 Write token used by the tenant D1 HTTP client. Secret. */
  CLOUDFLARE_D1_API_TOKEN: string;
  /** HMAC-SHA256 key that signs the `session` cookie. Secret. */
  SESSION_SECRET: string;
  /** Vectorize index that holds the question vectors. */
  VECTORIZE_QUESTIONS_INDEX?: string;
  /** Embeddings endpoint; `/api/embeddings` is appended (Ollama compatible). */
  EMBEDDINGS_URL?: string;
  /** Embeddings model name sent to the embeddings endpoint. */
  EMBEDDINGS_MODEL?: string;
  /** Free-form environment tag, for logs only. */
  ENVIRONMENT?: string;
}

/** Default question index; the question index is per environment, not per tenant. */
export const DEFAULT_VECTORIZE_QUESTIONS_INDEX = "elek-dev-questions";

/** `elek-<env>-questions` is a 1024 dimension cosine index (see infrastructure.md). */
export const QUESTION_VECTOR_DIMENSIONS = 1024;

/** The admin always embedded whole questions with bge-m3 through Ollama. */
export const DEFAULT_EMBEDDINGS_MODEL = "bge-m3:latest";
