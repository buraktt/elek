/**
 * External services of the API Worker, all over plain `fetch` (no SDKs).
 *
 * - Vectorize replaces Qdrant. The vectors are **shared**: user similarity
 *   compares every user of the product, so all user vectors live in one index
 *   in the default namespace, and question vectors in a second index.
 * - S3 presigned uploads replace the AWS SDK presigner (SigV4, query string).
 * - Mailjet replaces the Mongo `email` queue consumer for transactional mail.
 * - Firebase Cloud Messaging replaces the `notification` queue consumer.
 */
import { ApiError, bytesToHex, configured, hmacSha256, utf8, type Env } from "./core.ts";

// --- Vectorize -------------------------------------------------------------

export interface VectorizeMatch {
  id: string;
  score: number;
  metadata: Record<string, unknown>;
}

export type VectorizeIndex = "users" | "questions";

export const DEFAULT_VECTORIZE_USERS_INDEX = "elek-dev-votes";
export const DEFAULT_VECTORIZE_QUESTIONS_INDEX = "elek-dev-questions";
/** Shared namespace: one product-wide vector space per index. */
export const SHARED_NAMESPACE = "";

export function usersIndex(env: Env): string {
  return env.VECTORIZE_USERS_INDEX ?? DEFAULT_VECTORIZE_USERS_INDEX;
}

export function questionsIndex(env: Env): string {
  return env.VECTORIZE_QUESTIONS_INDEX ?? DEFAULT_VECTORIZE_QUESTIONS_INDEX;
}

function indexName(env: Env, index: VectorizeIndex): string {
  return index === "users" ? usersIndex(env) : questionsIndex(env);
}

function vectorizeUrl(env: Env, index: VectorizeIndex, action: string): string {
  return `https://api.cloudflare.com/client/v4/accounts/${env.CLOUDFLARE_ACCOUNT_ID}/vectorize/v2/indexes/${indexName(
    env,
    index,
  )}/${action}`;
}

interface VectorizeEnvelope {
  success?: boolean;
  errors?: Array<{ message?: string }>;
  result?: {
    matches?: Array<{ id?: unknown; score?: unknown; metadata?: unknown }>;
    count?: number;
  };
}

/** `body` may already be serialized: the upsert endpoint takes NDJSON, not JSON. */
async function vectorizeFetch(
  env: Env,
  index: VectorizeIndex,
  action: string,
  body: unknown,
): Promise<VectorizeEnvelope> {
  const response = await fetch(vectorizeUrl(env, index, action), {
    method: "POST",
    headers: {
      authorization: `Bearer ${configured(env.CLOUDFLARE_API_TOKEN, "CLOUDFLARE_API_TOKEN")}`,
      "content-type": "application/json",
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
  const text = await response.text();
  let envelope: VectorizeEnvelope = {};
  try {
    envelope = text.length > 0 ? (JSON.parse(text) as VectorizeEnvelope) : {};
  } catch {
    throw new ApiError(502, `vectorize: invalid JSON response (${response.status})`);
  }
  const message = envelope.errors?.find((error) => error.message)?.message;
  if (!response.ok || envelope.success === false || message !== undefined) {
    throw new ApiError(502, `vectorize: ${message ?? `status ${response.status}`}`);
  }
  return envelope;
}

/** Upsert vectors (NDJSON `{"id":..,"values":..,"metadata":..}`). */
export async function upsertVectors(
  env: Env,
  index: VectorizeIndex,
  vectors: Array<{ id: string; values: number[]; metadata?: Record<string, unknown> }>,
): Promise<number> {
  if (vectors.length === 0) {
    return 0;
  }
  const ndjson = vectors
    .map((vector) =>
      JSON.stringify({
        id: vector.id,
        values: vector.values,
        ...(vector.metadata === undefined ? {} : { metadata: vector.metadata }),
      }),
    )
    .join("\n");
  const envelope = await vectorizeFetch(env, index, "upsert", ndjson);
  return envelope.result?.count ?? vectors.length;
}

export async function queryVectors(
  env: Env,
  index: VectorizeIndex,
  vector: number[],
  topK: number,
  filter?: Record<string, unknown>,
): Promise<VectorizeMatch[]> {
  const envelope = await vectorizeFetch(env, index, "query", {
    vector,
    topK,
    returnValues: false,
    returnMetadata: "all",
    ...(filter === undefined ? {} : { filter }),
  });
  return (envelope.result?.matches ?? [])
    .filter((match) => typeof match.id === "string" && typeof match.score === "number")
    .map((match) => ({
      id: String(match.id),
      score: Number(match.score),
      metadata: match.metadata !== null && typeof match.metadata === "object" ? (match.metadata as Record<string, unknown>) : {},
    }));
}

export async function deleteVectors(env: Env, index: VectorizeIndex, ids: string[]): Promise<number> {
  if (ids.length === 0) {
    return 0;
  }
  const envelope = await vectorizeFetch(env, index, "delete", { ids });
  return envelope.result?.count ?? ids.length;
}

/** Fetch the stored vector of an id (used to read a user's vote vector back). */
export async function getVector(env: Env, index: VectorizeIndex, ids: string[]): Promise<Map<string, number[]>> {
  const found = new Map<string, number[]>();
  if (ids.length === 0) {
    return found;
  }
  const response = await fetch(vectorizeUrl(env, index, "get_by_ids"), {
    method: "POST",
    headers: {
      authorization: `Bearer ${configured(env.CLOUDFLARE_API_TOKEN, "CLOUDFLARE_API_TOKEN")}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({ ids }),
  });
  if (!response.ok) {
    throw new ApiError(502, `vectorize: status ${response.status}`);
  }
  const body = (await response.json()) as { result?: Array<{ id?: unknown; values?: unknown }> };
  for (const vector of body.result ?? []) {
    if (typeof vector.id === "string" && Array.isArray(vector.values)) {
      found.set(vector.id, vector.values.map((value) => Number(value)));
    }
  }
  return found;
}

// --- embeddings ------------------------------------------------------------

export interface EmbeddingOptions {
  url?: string;
  model?: string;
  dimensions: number;
}

/**
 * Embed a prompt with the Ollama-compatible endpoint the question generator
 * uses (`/api/embeddings`, `bge-m3` for questions). Optional: without a URL the
 * caller falls back to whatever is stored locally.
 */
export async function embedText(env: Env, prompt: string, options: EmbeddingOptions): Promise<number[]> {
  const baseUrl = options.url ?? env.EMBEDDINGS_URL;
  if (baseUrl === undefined || baseUrl.length === 0) {
    throw new ApiError(503, "EMBEDDINGS_URL is not configured");
  }
  const response = await fetch(`${baseUrl.replace(/\/+$/, "")}/api/embeddings`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ model: options.model ?? env.EMBEDDINGS_MODEL ?? "bge-m3:latest", prompt }),
  });
  if (!response.ok) {
    throw new ApiError(502, `embeddings: status ${response.status}`);
  }
  const body = (await response.json()) as { embedding?: unknown };
  const embedding = body.embedding;
  if (!Array.isArray(embedding) || embedding.length !== options.dimensions) {
    throw new ApiError(502, `embeddings: expected ${options.dimensions} dimensions`);
  }
  return embedding.map((value) => Number(value));
}

// --- S3 presigned uploads --------------------------------------------------

function amzDate(date: Date): { amz: string; stamp: string } {
  const iso = date.toISOString().replace(/[:-]|\.\d{3}/g, "");
  return { amz: iso, stamp: iso.slice(0, 8) };
}

/**
 * Presigned PUT URL (SigV4, query string). Needs only WebCrypto, matching the
 * 15 minute lifetime the AWS SDK presigner used.
 */
export async function presignPutUrl(
  env: Env,
  key: string,
  expiresInSeconds = 900,
  now = new Date(),
): Promise<string> {
  const { S3_ENDPOINT, S3_REGION, S3_BUCKET_NAME, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY } = env;
  if (
    S3_ENDPOINT === undefined ||
    S3_BUCKET_NAME === undefined ||
    S3_ACCESS_KEY_ID === undefined ||
    S3_SECRET_ACCESS_KEY === undefined
  ) {
    throw new ApiError(503, "S3 uploads are not configured");
  }
  const region = S3_REGION ?? "us-east-1";
  const endpoint = new URL(S3_ENDPOINT);
  const host = endpoint.host;
  const canonicalUri = `${endpoint.pathname.replace(/\/+$/, "")}/${S3_BUCKET_NAME}/${key
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/")}`;
  const { amz, stamp } = amzDate(now);
  const scope = `${stamp}/${region}/s3/aws4_request`;
  const query = new URLSearchParams({
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${S3_ACCESS_KEY_ID}/${scope}`,
    "X-Amz-Date": amz,
    "X-Amz-Expires": String(expiresInSeconds),
    "X-Amz-SignedHeaders": "host",
  });
  const canonicalRequest = [
    "PUT",
    canonicalUri,
    query.toString(),
    `host:${host}\n`,
    "host",
    "UNSIGNED-PAYLOAD",
  ].join("\n");
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amz,
    scope,
    bytesToHex(await sha256Bytes(canonicalRequest)),
  ].join("\n");
  let signingKey = utf8(`AWS4${S3_SECRET_ACCESS_KEY}`);
  for (const part of [stamp, region, "s3", "aws4_request"]) {
    signingKey = await hmacSha256(signingKey, part);
  }
  const signature = bytesToHex(await hmacSha256(signingKey, stringToSign));
  query.set("X-Amz-Signature", signature);
  return `${endpoint.protocol}//${host}${canonicalUri}?${query.toString()}`;
}

async function sha256Bytes(value: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", utf8(value) as unknown as ArrayBuffer));
}

/** Public URL of an object (the bucket is served through S3_PUBLIC_URL). */
export function publicObjectUrl(env: Env, key: string): string {
  const base = env.S3_PUBLIC_URL ?? "";
  return `${base.replace(/\/+$/, "")}/${key}`;
}

// --- email -----------------------------------------------------------------

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

/** Send one transactional email through Mailjet v3.1. */
export async function sendEmail(env: Env, message: EmailMessage): Promise<void> {
  if (env.MAILJET_API_KEY === undefined || env.MAILJET_API_SECRET === undefined) {
    throw new ApiError(503, "email is not configured");
  }
  const credentials = btoa(`${env.MAILJET_API_KEY}:${env.MAILJET_API_SECRET}`);
  const response = await fetch("https://api.mailjet.com/v3.1/send", {
    method: "POST",
    headers: { authorization: `Basic ${credentials}`, "content-type": "application/json" },
    body: JSON.stringify({
      Messages: [
        {
          From: {
            Email: env.MAILJET_DEFAULT_FROM_EMAIL ?? "no-reply@elek.app",
            Name: env.MAILJET_DEFAULT_FROM_NAME ?? "elek",
          },
          To: [{ Email: message.to }],
          Subject: message.subject,
          TextPart: message.text,
          ...(message.html === undefined ? {} : { HTMLPart: message.html }),
        },
      ],
    }),
  });
  if (!response.ok) {
    throw new ApiError(502, `mailjet: status ${response.status}`);
  }
}

// --- push notifications ----------------------------------------------------

export interface PushMessage {
  token: string;
  title: string;
  body: string;
  data?: Record<string, string>;
}

/**
 * Firebase Cloud Messaging HTTP v1. A Worker cannot read a service-account JSON
 * private key without an OAuth exchange, so the flow is: sign a JWT with the
 * service account key (RS256), exchange it for an access token, then send.
 * FCM_SERVICE_ACCOUNT_JSON holds the whole service-account JSON.
 */
export async function sendPush(env: Env, message: PushMessage): Promise<void> {
  const raw = env.FCM_SERVICE_ACCOUNT_JSON;
  if (raw === undefined || raw.length === 0) {
    return;
  }
  const account = JSON.parse(raw) as { client_email?: string; private_key?: string; project_id?: string };
  if (account.client_email === undefined || account.private_key === undefined || account.project_id === undefined) {
    return;
  }
  const oauthToken = await fcmToken(account.client_email, account.private_key);
  const response = await fetch(`https://fcm.googleapis.com/v1/projects/${account.project_id}/messages:send`, {
    method: "POST",
    headers: { authorization: `Bearer ${oauthToken}`, "content-type": "application/json" },
    body: JSON.stringify({
      message: {
        token: message.token,
        notification: { title: message.title, body: message.body },
        data: message.data ?? {},
      },
    }),
  });
  if (!response.ok) {
    throw new ApiError(502, `fcm: status ${response.status}`);
  }
}

async function fcmToken(clientEmail: string, privateKeyPem: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = btoa(JSON.stringify({ alg: "RS256", typ: "JWT" })).replace(/=+$/, "");
  const claims = btoa(
    JSON.stringify({
      iss: clientEmail,
      scope: "https://www.googleapis.com/auth/firebase.messaging",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    }),
  )
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  const signingInput = `${header}.${claims}`;
  const der = pemBody(privateKeyPem);
  const key = await crypto.subtle.importKey(
    "pkcs8",
    der as unknown as ArrayBuffer,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = new Uint8Array(
    await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, utf8(signingInput) as unknown as ArrayBuffer),
  );
  const assertion = `${signingInput}.${btoa(String.fromCharCode(...signature))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "")}`;
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
  });
  if (!response.ok) {
    throw new ApiError(502, `fcm: token exchange failed with status ${response.status}`);
  }
  const body = (await response.json()) as { access_token?: string };
  return body.access_token ?? "";
}

function pemBody(pem: string): Uint8Array {
  const body = pem
    .replace(/-----BEGIN [^-]+-----/g, "")
    .replace(/-----END [^-]+-----/g, "")
    .replace(/\s+/g, "");
  const binary = atob(body);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}
