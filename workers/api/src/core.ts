/**
 * Shared primitives of the elek API Worker.
 *
 * The API is one Worker serving the mobile clients on api.<zone>. Every endpoint
 * from the former Go API lives under src/routes/; this module holds what they
 * all share: bindings, ids, time, base64, API errors.
 */

export interface Env {
  /** Control-plane D1 database: the tenant registry and the admin users. */
  CONTROL_DB: D1Database;
  /**
   * Local development only: one bound database stands in for every tenant
   * database, because the D1 HTTP API has no local equivalent. Enabled by
   * LOCAL_TENANTS=1 in wrangler.jsonc (never set in prod).
   */
  TENANT_DB_LOCAL?: D1Database;
  LOCAL_TENANTS?: string;
  /** dev | prod, used in tenant database names. */
  ENVIRONMENT: string;
  /** Cloudflare account that owns the tenant databases and the Vectorize indexes. */
  CLOUDFLARE_ACCOUNT_ID: string;
  /** D1 + Vectorize token; also needed to provision a tenant database at registration. */
  CLOUDFLARE_API_TOKEN: string;
  /** Base64(PEM) RSA keys of the access tokens. */
  JWT_PRIVATE_KEY: string;
  JWT_PUBLIC_KEY: string;
  /** OAuth audiences. */
  GOOGLE_CLIENT_ID: string;
  APPLE_CLIENT_ID: string;
  /** S3 bucket for uploads (presigned URLs). */
  S3_ENDPOINT?: string;
  S3_REGION?: string;
  S3_BUCKET_NAME?: string;
  S3_ACCESS_KEY_ID?: string;
  S3_SECRET_ACCESS_KEY?: string;
  S3_PUBLIC_URL?: string;
  /** Vectorize indexes. Vectors are shared: user similarity compares every user. */
  VECTORIZE_USERS_INDEX?: string;
  VECTORIZE_QUESTIONS_INDEX?: string;
  /** Prompt embedding endpoint (Ollama compatible) for question vectors. */
  EMBEDDINGS_URL?: string;
  EMBEDDINGS_MODEL?: string;
  /** Firebase service account JSON for push notifications (optional). */
  FCM_SERVICE_ACCOUNT_JSON?: string;
  /** Origin allowed to call the API from a browser (the admin SPA). */
  ADMIN_ORIGIN?: string;
  /** Optional Mailjet transactional email. */
  MAILJET_API_KEY?: string;
  MAILJET_API_SECRET?: string;
  MAILJET_DEFAULT_FROM_EMAIL?: string;
  MAILJET_DEFAULT_FROM_NAME?: string;
}

export const ACCESS_TOKEN_TTL_SECONDS = 5 * 60;
export const REFRESH_TOKEN_TTL_DAYS = 30;
export const DEFAULT_VECTORIZE_USERS_INDEX = "elek-dev-votes";

/**
 * ApiError carries the HTTP status and the machine-readable code of the answer.
 * The body is the one the Go API wrote (pkg/util/error_response):
 * `{"code": "...", "message": "...", "data": ...}`.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly data?: unknown;

  constructor(status: number, message: string, options: { code?: string; data?: unknown } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = options.code ?? defaultCode(status);
    if (options.data !== undefined) {
      this.data = options.data;
    }
  }
}

const STATUS_CODES: Record<number, string> = {
  400: "BAD_REQUEST",
  401: "UNAUTHORIZED",
  403: "FORBIDDEN",
  404: "NOT_FOUND",
  409: "CONFLICT",
  422: "UNPROCESSABLE_ENTITY",
  429: "TOO_MANY_REQUESTS",
  500: "INTERNAL_SERVER_ERROR",
  502: "BAD_GATEWAY",
  503: "SERVICE_UNAVAILABLE",
};

function defaultCode(status: number): string {
  return STATUS_CODES[status] ?? "ERROR";
}

export function badRequest(message: string, code = "BAD_REQUEST"): ApiError {
  return new ApiError(400, message, { code });
}

export function unauthorized(message = "Unauthorized", code = "UNAUTHORIZED"): ApiError {
  return new ApiError(401, message, { code });
}

export function forbidden(message = "Forbidden", code = "FORBIDDEN"): ApiError {
  return new ApiError(403, message, { code });
}

export function notFound(message = "Not found", code = "NOT_FOUND"): ApiError {
  return new ApiError(404, message, { code });
}

export function conflict(message = "Already exists", code = "CONFLICT"): ApiError {
  return new ApiError(409, message, { code });
}

/** KSUID: 4-byte big-endian seconds + 16 random bytes, base62 encoded, 27 chars. */
const BASE62 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

export function ksuid(): string {
  const bytes = new Uint8Array(20);
  const seconds = Math.floor(Date.now() / 1000);
  bytes[0] = (seconds >>> 24) & 0xff;
  bytes[1] = (seconds >>> 16) & 0xff;
  bytes[2] = (seconds >>> 8) & 0xff;
  bytes[3] = seconds & 0xff;
  bytes.set(crypto.getRandomValues(new Uint8Array(16)), 4);

  let value = 0n;
  for (const byte of bytes) {
    value = (value << 8n) | BigInt(byte);
  }
  let encoded = "";
  while (value > 0n) {
    encoded = BASE62[Number(value % 62n)] + encoded;
    value /= 62n;
  }
  return encoded.padStart(27, "0");
}

export function randomHex(bytes: number): string {
  return [...crypto.getRandomValues(new Uint8Array(bytes))]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export function nowMillis(): number {
  return Date.now();
}

export function isoFromMillis(milliseconds: number | null | undefined): string | null {
  if (milliseconds === null || milliseconds === undefined || milliseconds === 0) {
    return null;
  }
  return new Date(milliseconds).toISOString();
}

export function millisFromIso(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.trunc(value);
  }
  if (typeof value === "string" && value.trim().length > 0) {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? null : parsed;
  }
  return null;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

export function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

export function bytesToBase64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function base64UrlToBytes(value: string): Uint8Array {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  return base64ToBytes(base64);
}

export function utf8(value: string): Uint8Array {
  return new TextEncoder().encode(value);
}

export function hexToBytes(value: string): Uint8Array {
  const bytes = new Uint8Array(value.length / 2);
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Number.parseInt(value.slice(index * 2, index * 2 + 2), 16);
  }
  return bytes;
}

export function bytesToHex(bytes: Uint8Array): string {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Timing-safe byte comparison. */
export function timingSafeEqual(left: Uint8Array, right: Uint8Array): boolean {
  const length = Math.max(left.length, right.length);
  let difference = left.length === right.length ? 0 : 1;
  for (let index = 0; index < length; index += 1) {
    difference |= (left[index] ?? 0) ^ (right[index] ?? 0);
  }
  return difference === 0;
}

/** sha256 hex digest. */
export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", utf8(value));
  return bytesToHex(new Uint8Array(digest));
}

export async function hmacSha256(key: Uint8Array, value: string): Promise<Uint8Array> {
  const cryptoKey = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", cryptoKey, utf8(value)));
}
