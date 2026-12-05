/**
 * Bindings and vars of the admin API Worker.
 *
 * Secrets are declared in `infra/variables.tf` (OpenTofu) and put on the Worker
 * with `wrangler secret put`; plain vars come from `wrangler.jsonc`.
 */
export interface Env {
  /** Control-plane D1 database (`elek-<env>-control`). */
  CONTROL_DB: D1Database;
  /** Per-environment data database (`elek-<env>-data`); every product table lives here. */
  DATA_DB: D1Database;
  /** HMAC-SHA256 key that signs the `session` cookie. Secret. */
  SESSION_SECRET: string;
  /** Qdrant host (no scheme, no port; REST port 6333). */
  QDRANT_HOSTNAME: string;
  /** "true" for https. */
  QDRANT_TLS_ENABLED: string;
  /** Qdrant API key. Secret. */
  QDRANT_API_KEY: string;
  /** Free-form environment tag, for logs only. */
  ENVIRONMENT?: string;
}

/** The Qdrant collection with one point per question (payload `questionId`). */
export const QDRANT_QUESTIONS_COLLECTION = "questions_bgem3";
