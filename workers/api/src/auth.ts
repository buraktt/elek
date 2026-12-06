/**
 * Authentication of the API Worker.
 *
 * Access tokens are RS256 JWTs with `sub` = user id and a 5 minute lifetime —
 * the same contract as the Go API (pkg/util/jwt) — so the keys stay the
 * base64-encoded PEM pair in JWT_PRIVATE_KEY / JWT_PUBLIC_KEY.
 *
 * Passwords are stored as `pbkdf2-sha256$<iterations>$<salt-hex>$<hash-hex>`.
 * The Go API used bcrypt; a Worker cannot run bcrypt without a JS blowfish
 * implementation, so legacy bcrypt hashes do not verify here (documented in
 * .agents/docs/api/d1-migration.md) and users with one must reset the password.
 */
import {
  ApiError,
  ACCESS_TOKEN_TTL_SECONDS,
  base64ToBytes,
  base64UrlToBytes,
  bytesToBase64Url,
  bytesToHex,
  hexToBytes,
  hmacSha256,
  randomHex,
  sha256Hex,
  timingSafeEqual,
  unauthorized,
  utf8,
  type Env,
} from "./core.ts";
import type { SessionUser } from "./http.ts";

// Workers WebCrypto rejects PBKDF2 above 100000 iterations.
const PBKDF2_ITERATIONS = 100_000;

function pemToDer(base64Pem: string): Uint8Array {
  const pem = new TextDecoder().decode(base64ToBytes(base64Pem.trim()));
  const body = pem
    .replace(/-----BEGIN [^-]+-----/g, "")
    .replace(/-----END [^-]+-----/g, "")
    .replace(/\s+/g, "");
  if (body.length === 0) {
    // Tolerate a bare base64 DER value in the secret.
    return base64ToBytes(base64Pem.trim());
  }
  return base64ToBytes(body);
}

async function privateKey(env: Env): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "pkcs8",
    pemToDer(env.JWT_PRIVATE_KEY) as unknown as ArrayBuffer,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );
}

async function publicKey(env: Env): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "spki",
    pemToDer(env.JWT_PUBLIC_KEY) as unknown as ArrayBuffer,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"],
  );
}

function b64urlJson(value: unknown): string {
  return bytesToBase64Url(utf8(JSON.stringify(value)));
}

/** Sign an access token for a user id (sub), expiring in five minutes. */
export async function signAccessToken(env: Env, userId: string): Promise<string> {
  const header = b64urlJson({ alg: "RS256", typ: "JWT" });
  const payload = b64urlJson({
    sub: userId,
    exp: Math.floor(Date.now() / 1000) + ACCESS_TOKEN_TTL_SECONDS,
  });
  const signingInput = `${header}.${payload}`;
  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    await privateKey(env),
    utf8(signingInput) as unknown as ArrayBuffer,
  );
  return `${signingInput}.${bytesToBase64Url(new Uint8Array(signature))}`;
}

interface JwtClaims {
  sub?: string;
  exp?: number;
  iss?: string;
  aud?: string | string[];
  email?: string;
  email_verified?: string | boolean;
  [claim: string]: unknown;
}

function decodeClaims(token: string): { claims: JwtClaims; signingInput: string; signature: Uint8Array } | null {
  const parts = token.split(".");
  if (parts.length !== 3) {
    return null;
  }
  try {
    const claims = JSON.parse(new TextDecoder().decode(base64UrlToBytes(parts[1] as string))) as JwtClaims;
    return {
      claims,
      signingInput: `${parts[0]}.${parts[1]}`,
      signature: base64UrlToBytes(parts[2] as string),
    };
  } catch {
    return null;
  }
}

/** Verify an access token and return its subject. Throws 401 on any problem. */
export async function verifyAccessToken(env: Env, token: string): Promise<string> {
  const decoded = decodeClaims(token);
  if (decoded === null) {
    throw unauthorized("Invalid access token");
  }
  const valid = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    await publicKey(env),
    decoded.signature as unknown as ArrayBuffer,
    utf8(decoded.signingInput) as unknown as ArrayBuffer,
  );
  if (!valid) {
    throw unauthorized("Invalid access token");
  }
  const { claims } = decoded;
  if (typeof claims.exp !== "number" || claims.exp * 1000 <= Date.now()) {
    throw unauthorized("Access token expired", "TOKEN_EXPIRED");
  }
  if (typeof claims.sub !== "string" || claims.sub.length === 0) {
    throw unauthorized("Invalid access token");
  }
  return claims.sub;
}

/** Bearer token of a request; 401 when the header is missing or not a bearer. */
export function bearerToken(request: Request): string {
  const header = request.headers.get("authorization");
  if (header === null || header.length === 0) {
    throw unauthorized("Authorization header is missing");
  }
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (token.length === 0) {
    throw unauthorized("Could not find bearer token in Authorization header");
  }
  return token;
}

// --- password hashing ------------------------------------------------------

export async function hashPassword(password: string): Promise<string> {
  const salt = randomHex(16);
  const derived = await pbkdf2(password, salt, PBKDF2_ITERATIONS);
  return `pbkdf2-sha256$${PBKDF2_ITERATIONS}$${salt}$${bytesToHex(derived)}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2-sha256") {
    // bcrypt or an empty hash: cannot verify in a Worker.
    return false;
  }
  const iterations = Number.parseInt(parts[1] as string, 10);
  const salt = parts[2] as string;
  const expected = hexToBytes(parts[3] as string);
  if (!Number.isFinite(iterations) || iterations <= 0) {
    return false;
  }
  const derived = await pbkdf2(password, salt, iterations);
  return timingSafeEqual(derived, expected);
}

async function pbkdf2(password: string, saltHex: string, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", utf8(password) as unknown as ArrayBuffer, "PBKDF2", false, [
    "deriveBits",
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: hexToBytes(saltHex) as unknown as ArrayBuffer, iterations, hash: "SHA-256" },
    key,
    256,
  );
  return new Uint8Array(bits);
}

// --- OAuth ID tokens (Google, Apple) --------------------------------------

interface Jwk {
  kid?: string;
  kty?: string;
  n?: string;
  e?: string;
  alg?: string;
  use?: string;
}

const jwksCache = new Map<string, { keys: Jwk[]; fetchedAt: number }>();
const JWKS_TTL_MS = 60 * 60 * 1000;

async function fetchJwks(url: string): Promise<Jwk[]> {
  const cached = jwksCache.get(url);
  if (cached !== undefined && Date.now() - cached.fetchedAt < JWKS_TTL_MS) {
    return cached.keys;
  }
  const response = await fetch(url);
  if (!response.ok) {
    throw new ApiError(401, "could not load the provider keys", { code: "INVALID_ID_TOKEN" });
  }
  const body = (await response.json()) as { keys?: Jwk[] };
  const keys = body.keys ?? [];
  jwksCache.set(url, { keys, fetchedAt: Date.now() });
  return keys;
}

export interface IdTokenClaims {
  sub: string;
  email?: string;
  emailVerified: boolean;
  name?: string;
  raw: JwtClaims;
}

/**
 * Verify an OIDC ID token against the provider's JWKS, issuer and audience.
 * Google: https://www.googleapis.com/oauth2/v3/certs, Apple:
 * https://appleid.apple.com/auth/keys.
 */
export async function verifyIdToken(
  token: string,
  options: { jwksUrl: string; issuer: string; audience: string; emailFromApple?: boolean },
): Promise<IdTokenClaims> {
  const decoded = decodeClaims(token);
  if (decoded === null) {
    throw new ApiError(401, "invalid id token", { code: "INVALID_ID_TOKEN" });
  }
  const { claims } = decoded;
  const keys = await fetchJwks(options.jwksUrl);
  const header = JSON.parse(new TextDecoder().decode(base64UrlToBytes(token.split(".")[0] as string))) as {
    kid?: string;
  };
  const candidates = keys.filter((key) => key.kid === undefined || key.kid === header.kid);
  let valid = false;
  for (const jwk of candidates) {
    if (jwk.n === undefined || jwk.e === undefined) {
      continue;
    }
    const key = await crypto.subtle.importKey(
      "jwk",
      { kty: "RSA", n: jwk.n, e: jwk.e, alg: "RS256", ext: true },
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["verify"],
    );
    const ok = await crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5",
      key,
      decoded.signature as unknown as ArrayBuffer,
      utf8(decoded.signingInput) as unknown as ArrayBuffer,
    );
    if (ok) {
      valid = true;
      break;
    }
  }
  if (!valid) {
    throw new ApiError(401, "id token signature is invalid", { code: "INVALID_ID_TOKEN" });
  }
  if (claims.iss !== options.issuer) {
    throw new ApiError(401, "id token issuer mismatch", { code: "INVALID_ID_TOKEN" });
  }
  const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!audiences.includes(options.audience)) {
    throw new ApiError(401, "id token audience mismatch", { code: "INVALID_ID_TOKEN" });
  }
  if (typeof claims.exp === "number" && claims.exp * 1000 <= Date.now()) {
    throw new ApiError(401, "id token expired", { code: "INVALID_ID_TOKEN" });
  }
  const sub = typeof claims.sub === "string" ? claims.sub : "";
  if (sub.length === 0) {
    throw new ApiError(401, "id token has no subject", { code: "INVALID_ID_TOKEN" });
  }
  const email = typeof claims.email === "string" ? claims.email : undefined;
  const emailVerified =
    claims.email_verified === true || claims.email_verified === "true" || options.emailFromApple === true;
  return { sub, email, emailVerified, raw: claims };
}

// --- sessions --------------------------------------------------------------

/** Refresh token wire format: 64 hex chars; the value is stored as its sha256. */
export function newRefreshToken(): string {
  return randomHex(32);
}

export async function refreshTokenHash(token: string): Promise<string> {
  return sha256Hex(token);
}

/** HMAC key used to sign anything that must not be forgeable client-side. */
export function hmacKey(env: Env): Uint8Array {
  return utf8(`${env.JWT_PUBLIC_KEY}:${env.ENVIRONMENT}`);
}

export async function signValue(env: Env, value: string): Promise<string> {
  return bytesToHex(await hmacSha256(hmacKey(env), value));
}

export function sessionUser(userId: string, isAdmin: boolean): SessionUser {
  return { id: userId, isAdmin };
}
