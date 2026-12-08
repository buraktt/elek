/**
 * Sign in with Apple, server side: the client secret, the authorization-code
 * exchange at login and the token revocation at account deletion.
 *
 * Apple only lists an app under "Sign in with Apple" in the user's Apple ID
 * settings while the app holds a valid refresh token for them. App Store
 * guideline 5.1.1(v) therefore requires the server to revoke that token when the
 * account is deleted (https://developer.apple.com/documentation/sign_in_with_apple/revoke_tokens).
 * The client secret is an ES256 JWT signed with the .p8 key of the developer team.
 */
import { base64ToBytes, bytesToBase64Url, utf8, type Env } from "./core.ts";

const APPLE_AUDIENCE = "https://appleid.apple.com";
const TOKEN_URL = "https://appleid.apple.com/auth/token";
const REVOKE_URL = "https://appleid.apple.com/auth/revoke";
/** Lifetime of one client secret; Apple allows up to six months. */
const CLIENT_SECRET_TTL_SECONDS = 5 * 60;

/** Key of the Apple refresh token inside the identity's `data` JSON. */
export const APPLE_REFRESH_TOKEN_KEY = "appleRefreshToken";

export interface AppleCredentials {
  clientId: string;
  teamId: string;
  keyId: string;
  privateKey: string;
}

/** The Apple server credentials, or null when any of the four secrets is unset. */
export function appleCredentials(env: Env): AppleCredentials | null {
  const { APPLE_CLIENT_ID, APPLE_TEAM_ID, APPLE_KEY_ID, APPLE_PRIVATE_KEY } = env;
  if (
    APPLE_CLIENT_ID === undefined ||
    APPLE_CLIENT_ID.length === 0 ||
    APPLE_TEAM_ID === undefined ||
    APPLE_TEAM_ID.length === 0 ||
    APPLE_KEY_ID === undefined ||
    APPLE_KEY_ID.length === 0 ||
    APPLE_PRIVATE_KEY === undefined ||
    APPLE_PRIVATE_KEY.length === 0
  ) {
    return null;
  }
  return { clientId: APPLE_CLIENT_ID, teamId: APPLE_TEAM_ID, keyId: APPLE_KEY_ID, privateKey: APPLE_PRIVATE_KEY };
}

/** The .p8 file as PEM text, or the same PEM base64-encoded (like the JWT keys). */
function privateKeyDer(secret: string): Uint8Array {
  const text = secret.trim();
  const pem = text.includes("-----BEGIN") ? text : new TextDecoder().decode(base64ToBytes(text));
  const body = pem
    .replace(/-----BEGIN [^-]+-----/g, "")
    .replace(/-----END [^-]+-----/g, "")
    .replace(/\s+/g, "");
  return base64ToBytes(body);
}

function b64urlJson(value: unknown): string {
  return bytesToBase64Url(utf8(JSON.stringify(value)));
}

/** The ES256 client secret JWT Apple expects on /auth/token and /auth/revoke. */
export async function appleClientSecret(credentials: AppleCredentials, now = new Date()): Promise<string> {
  const issuedAt = Math.floor(now.getTime() / 1000);
  const signingInput = `${b64urlJson({ alg: "ES256", kid: credentials.keyId, typ: "JWT" })}.${b64urlJson({
    iss: credentials.teamId,
    iat: issuedAt,
    exp: issuedAt + CLIENT_SECRET_TTL_SECONDS,
    aud: APPLE_AUDIENCE,
    sub: credentials.clientId,
  })}`;
  const key = await crypto.subtle.importKey(
    "pkcs8",
    privateKeyDer(credentials.privateKey) as unknown as ArrayBuffer,
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"],
  );
  // WebCrypto answers the raw r||s signature, which is the JWS form of ES256.
  const signature = new Uint8Array(
    await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, utf8(signingInput) as unknown as ArrayBuffer),
  );
  return `${signingInput}.${bytesToBase64Url(signature)}`;
}

/**
 * Trade the one-time authorization code of a login for the refresh token. Answers
 * null when the credentials are not configured, the code is empty or Apple refuses
 * it: the login itself does not depend on this, so the failure is only logged.
 */
export async function exchangeAuthorizationCode(env: Env, code: string): Promise<string | null> {
  const credentials = appleCredentials(env);
  if (credentials === null || code.length === 0) {
    return null;
  }
  try {
    const response = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: credentials.clientId,
        client_secret: await appleClientSecret(credentials),
        code,
        grant_type: "authorization_code",
      }),
    });
    if (!response.ok) {
      console.warn(`apple: authorization code exchange failed with status ${response.status}`);
      return null;
    }
    const body = (await response.json()) as { refresh_token?: unknown };
    return typeof body.refresh_token === "string" && body.refresh_token.length > 0 ? body.refresh_token : null;
  } catch (error) {
    console.warn("apple: authorization code exchange failed", error);
    return null;
  }
}

/**
 * Revoke a refresh token, which removes the app from the user's "Sign in with
 * Apple" list. Apple answers 400 `invalid_grant` when the token is already gone
 * (the user revoked it in their settings); that is the state we want, so it counts
 * as success. Any other failure throws so the caller can keep the account and let
 * the user retry.
 */
export async function revokeRefreshToken(env: Env, refreshToken: string): Promise<void> {
  const credentials = appleCredentials(env);
  if (credentials === null) {
    throw new Error("Apple credentials are not configured");
  }
  const response = await fetch(REVOKE_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: credentials.clientId,
      client_secret: await appleClientSecret(credentials),
      token: refreshToken,
      token_type_hint: "refresh_token",
    }),
  });
  if (response.ok) {
    return;
  }
  const detail = (await response.text().catch(() => "")).slice(0, 300);
  if (response.status === 400 && detail.includes("invalid_grant")) {
    return;
  }
  throw new Error(`apple: revoke failed with status ${response.status} ${detail}`);
}
