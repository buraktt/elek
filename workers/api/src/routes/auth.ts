/**
 * Public authentication routes: the Google and Apple logins and the refresh.
 * Sign in with Google or Apple is the only way in; there is no email/password
 * login and no registration route.
 *
 * Differences from the Go implementation, all forced by the Worker runtime:
 *
 * - Rate limiting (Redis) and Sentry around the login endpoints do not exist in
 *   the Worker: there is no Redis binding and no Sentry SDK (zero dependencies).
 *   A Cloudflare rate-limiting rule in front of /user/* takes their place.
 * - The single Mongo `identities` collection is one `identities` table in the
 *   shared data database, so a login by subject is one query (`findIdentity`);
 *   see data/identities.ts.
 * - The refresh endpoint rotates the token and sends the new one back; Go
 *   validated the token and answered `{accessToken}` only. Both mobile clients
 *   already read an optional `refreshToken` from that response, so the extra
 *   field is compatible.
 */
import { ApiError, configured, ksuid, type Env } from "../core.ts";
import { json, type Ctx, type Router } from "../http.ts";
import { APPLE_REFRESH_TOKEN_KEY, exchangeAuthorizationCode } from "../apple.ts";
import { signAccessToken, verifyIdToken, type IdTokenClaims } from "../auth.ts";
import { createIdentity, findIdentity, findIdentityByEmail, mergeIdentityData, PROVIDER } from "../data/identities.ts";
import {
  createRefreshToken,
  findRefreshToken,
  isRefreshTokenExpired,
  rotateRefreshToken,
} from "../data/refresh-tokens.ts";
import { createUser } from "../data/users.ts";
import { USER_STATE } from "../rows.ts";

const GOOGLE_JWKS_URL = "https://www.googleapis.com/oauth2/v3/certs";
const GOOGLE_ISSUER = "https://accounts.google.com";
const APPLE_JWKS_URL = "https://appleid.apple.com/auth/keys";
const APPLE_ISSUER = "https://appleid.apple.com";

/** The `{accessToken, refreshToken}` body of model.LoginResponse. */
export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
}

/**
 * Read the JSON body. A body that does not parse is the Go handlers'
 * 400 INVALID_REQUEST_BODY (the foundation's readJson already treats an empty
 * body as `{}`, like json.UnmarshalRead on a nil reader).
 */
export async function requestBody<T>(ctx: Ctx): Promise<T> {
  try {
    return await ctx.body<T>();
  } catch {
    throw new ApiError(400, "Invalid request body", { code: "INVALID_REQUEST_BODY" });
  }
}

/** Issue the access token and a stored refresh token for an authenticated user. */
export async function issueSession(env: Env, userId: string, userAgent: string): Promise<LoginResponse> {
  const accessToken = await signAccessToken(env, userId);
  const refreshToken = await createRefreshToken(env, { userId, userAgent });
  return { accessToken, refreshToken };
}

function userAgentOf(ctx: Ctx): string {
  return ctx.request.headers.get("user-agent") ?? "";
}

/** A 200 with no body, which is what some Go handlers wrote. */
export function emptyOk(): Response {
  return new Response(null, { status: 200 });
}

export function registerAuth(router: Router): void {
  router.post("/user/loginWithGoogle", loginWithGoogle, { public: true });
  router.post("/user/loginWithApple", loginWithApple, { public: true });
  router.post("/user/refreshAccessToken", refreshAccessToken, { public: true });
}

/**
 * POST /user/loginWithGoogle {idToken}
 *
 * Go `IdentityService.LoginWithGoogle`: verify the ID token against Google's
 * JWKS and the GOOGLE_CLIENT_ID audience, use the subject as the identity, and
 * create user + identity on first login (the name comes from the token claims).
 *
 * Go answered 500 when the token did not verify; the Worker keeps the 401
 * INVALID_ID_TOKEN of `verifyIdToken`, because an unauthenticated caller with a
 * bad token is a client error, not a server failure.
 */
async function loginWithGoogle(ctx: Ctx): Promise<Response> {
  const body = await requestBody<{ idToken?: string }>(ctx);
  const idToken = typeof body.idToken === "string" ? body.idToken : "";

  const claims = await verifyIdToken(idToken, {
    jwksUrl: GOOGLE_JWKS_URL,
    issuer: GOOGLE_ISSUER,
    audience: configured(ctx.env.GOOGLE_CLIENT_ID, "GOOGLE_CLIENT_ID"),
  });

  const identity = await findIdentity(ctx.env, claims.sub);
  if (identity !== null) {
    return json(await issueSession(ctx.env, identity.user, userAgentOf(ctx)));
  }

  const name = typeof claims.raw["name"] === "string" ? (claims.raw["name"] as string) : "";
  const userId = await signUpSocial(ctx.env, name, claims, claims.raw, PROVIDER.google);
  return json(await issueSession(ctx.env, userId, userAgentOf(ctx)));
}

/**
 * POST /user/loginWithApple {idToken, authorizationCode}
 *
 * Go `IdentityService.LoginWithApple`: the subject is the identity. Like the Go
 * code, the authorization code is exchanged for Apple tokens and the refresh token
 * is stored on the identity (`data.appleRefreshToken`); account deletion revokes it
 * so the app disappears from the user's "Sign in with Apple" list. The exchange
 * needs the Apple team id, key id and private key (apple.ts); when they are unset,
 * or Apple refuses the code, the login still succeeds and nothing is stored.
 *
 * Apple never puts the name in the ID token: it hands it to the app once, on the
 * first authorization, so the client sends it as the optional `fullName`.
 */
async function loginWithApple(ctx: Ctx): Promise<Response> {
  const body = await requestBody<{ idToken?: string; authorizationCode?: string; fullName?: string }>(ctx);
  const idToken = typeof body.idToken === "string" ? body.idToken : "";

  const claims = await verifyIdToken(idToken, {
    jwksUrl: APPLE_JWKS_URL,
    issuer: APPLE_ISSUER,
    audience: configured(ctx.env.APPLE_CLIENT_ID, "APPLE_CLIENT_ID"),
    emailFromApple: true,
  });

  const authorizationCode = typeof body.authorizationCode === "string" ? body.authorizationCode : "";
  const refreshToken = await exchangeAuthorizationCode(ctx.env, authorizationCode);

  const identity = await findIdentity(ctx.env, claims.sub);
  if (identity !== null) {
    if (refreshToken !== null) {
      // Every login hands out a fresh token; keep the newest so accounts that
      // registered before the exchange existed become revocable too.
      await mergeIdentityData(ctx.env, identity.id, { [APPLE_REFRESH_TOKEN_KEY]: refreshToken });
    }
    return json(await issueSession(ctx.env, identity.user, userAgentOf(ctx)));
  }

  const name = typeof body.fullName === "string" ? body.fullName.trim() : "";
  const identityData = refreshToken === null ? claims.raw : { ...claims.raw, [APPLE_REFRESH_TOKEN_KEY]: refreshToken };
  const userId = await signUpSocial(ctx.env, name, claims, identityData, PROVIDER.apple);
  return json(await issueSession(ctx.env, userId, userAgentOf(ctx)));
}

/**
 * First login with a provider subject. When a verified email of the ID token
 * already belongs to an identity (of any provider), the new provider identity is
 * attached to that user, so the same person signing in with Google and with
 * Apple (or with a legacy email identity) ends up in one account. Otherwise a
 * new user is created in the onboarding state "register", which sends the client
 * to the name and birthdate step (name prefilled from the provider). An unverified email never
 * merges: it would let anybody claim another person's account.
 *
 * Answers the id of the user the new identity belongs to.
 */
async function signUpSocial(
  env: Env,
  name: string,
  claims: IdTokenClaims,
  identityData: Record<string, unknown>,
  provider: typeof PROVIDER.google | typeof PROVIDER.apple,
): Promise<string> {
  if (claims.email !== undefined && claims.emailVerified) {
    const existing = await findIdentityByEmail(env, claims.email);
    if (existing !== null) {
      await createIdentity(env, {
        provider,
        identity: claims.sub,
        user: existing.user,
        password: "",
        data: identityData,
      });
      return existing.user;
    }
  }

  const userId = ksuid();
  await createUser(env, { id: userId, isActive: true, name, state: USER_STATE.register });
  await createIdentity(env, {
    provider,
    identity: claims.sub,
    user: userId,
    password: "",
    data: identityData,
  });
  return userId;
}

/**
 * POST /user/refreshAccessToken {refreshToken}
 *
 * Go `UserService.RefreshAccessToken` validated the token and answered a new
 * access token. The Worker rotates as well (delete the presented row, store a
 * fresh one) and enforces the 30 day lifetime. Every problem is the same
 * 401 INVALID_REFRESH_TOKEN.
 */
async function refreshAccessToken(ctx: Ctx): Promise<Response> {
  const body = await requestBody<{ refreshToken?: string }>(ctx);
  const presented = typeof body.refreshToken === "string" ? body.refreshToken : "";

  const found = presented.length === 0 ? null : await findRefreshToken(ctx.env, presented);
  if (found === null || isRefreshTokenExpired(found)) {
    throw new ApiError(401, "Invalid refresh token", { code: "INVALID_REFRESH_TOKEN" });
  }

  const userId = found.user;
  const accessToken = await signAccessToken(ctx.env, userId);
  const refreshToken = await rotateRefreshToken(ctx.env, presented, {
    userId,
    userAgent: userAgentOf(ctx),
  });
  return json({ accessToken, refreshToken });
}
