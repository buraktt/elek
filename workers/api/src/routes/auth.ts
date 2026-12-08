/**
 * Public authentication routes (POST /user/register, the three logins and the
 * refresh), ported from cmd/api/handler/user/{register,login_with_email,
 * login_with_google,login_with_apple,refresh_access_token}.go and
 * pkg/service/{user,identity,refresh_token}.go.
 *
 * Differences from the Go implementation, all forced by the Worker runtime:
 *
 * - Rate limiting (Redis) and Sentry around the login endpoints do not exist in
 *   the Worker: there is no Redis binding and no Sentry SDK (zero dependencies).
 *   A Cloudflare rate-limiting rule in front of /user/* takes their place.
 * - The single Mongo `identities` collection is one `identities` table in the
 *   shared data database, so a login by email/Google/Apple subject is one query
 *   (`findIdentity`); see data/identities.ts.
 * - bcrypt does not exist in a Worker: passwords are stored as
 *   `pbkdf2-sha256$...` (src/auth.ts), so legacy bcrypt hashes only verify after
 *   a password reset.
 * - Registration answers the tokens of the freshly created user (the Go handler
 *   wrote an empty 200 and the client logged in again with the default
 *   password). The fields are additive: `{accessToken, refreshToken}`.
 * - The refresh endpoint rotates the token and sends the new one back; Go
 *   validated the token and answered `{accessToken}` only. Both mobile clients
 *   already read an optional `refreshToken` from that response, so the extra
 *   field is compatible.
 */
import { ApiError, configured, ksuid, type Env } from "../core.ts";
import { json, type Ctx, type Router } from "../http.ts";
import { APPLE_REFRESH_TOKEN_KEY, exchangeAuthorizationCode } from "../apple.ts";
import { hashPassword, signAccessToken, verifyIdToken, verifyPassword } from "../auth.ts";
import { createIdentity, findIdentity, mergeIdentityData, PROVIDER } from "../data/identities.ts";
import {
  createRefreshToken,
  findRefreshToken,
  isRefreshTokenExpired,
  rotateRefreshToken,
} from "../data/refresh-tokens.ts";
import { createUser } from "../data/users.ts";
import { USER_STATE, type User } from "../rows.ts";

/**
 * The default password of pkg/service/user.go Register: the identity was created
 * with "123456" and the welcome email (commented out in the Go code) was meant
 * to tell the user. Kept as is, so clients that register and then log in with
 * that password keep working.
 */
export const DEFAULT_REGISTER_PASSWORD = "123456";

const GOOGLE_JWKS_URL = "https://www.googleapis.com/oauth2/v3/certs";
const GOOGLE_ISSUER = "https://accounts.google.com";
const APPLE_JWKS_URL = "https://appleid.apple.com/auth/keys";
const APPLE_ISSUER = "https://appleid.apple.com";

/** pkg/service/user.go `isEmailValid`, character for character (lowercase only). */
const EMAIL_PATTERN = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,4}$/;

export function isEmailValid(email: string): boolean {
  return EMAIL_PATTERN.test(email);
}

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
  router.post("/user/register", registerUser, { public: true });
  router.post("/user/loginWithEmail", loginWithEmail, { public: true });
  router.post("/user/loginWithGoogle", loginWithGoogle, { public: true });
  router.post("/user/loginWithApple", loginWithApple, { public: true });
  router.post("/user/refreshAccessToken", refreshAccessToken, { public: true });
}

/**
 * POST /user/register {email}
 *
 * Go `UserService.Register`: validate the address, do nothing when an identity
 * with that address already exists, otherwise create the user in the onboarding
 * state "register" plus an email identity with the default password.
 *
 * The user and its identity are written to the shared data database.
 */
async function registerUser(ctx: Ctx): Promise<Response> {
  const body = await requestBody<{ email?: string }>(ctx);
  const email = typeof body.email === "string" ? body.email : "";
  if (!isEmailValid(email)) {
    throw new ApiError(400, "Invalid email address", { code: "INVALID_EMAIL" });
  }

  const existing = await findIdentity(ctx.env, email);
  if (existing !== null) {
    // "User already exists": the Go service answered (nil, nil) and the handler
    // wrote a 200 without a body. No tokens here — an address that already has
    // an identity must not hand out a session.
    return emptyOk();
  }

  const { env } = ctx;
  const userId = ksuid();

  const user = await createUser(env, {
    id: userId,
    isActive: true,
    state: USER_STATE.register,
  });
  await createIdentity(env, {
    provider: PROVIDER.email,
    identity: email,
    user: userId,
    password: await hashPassword(DEFAULT_REGISTER_PASSWORD),
  });

  return json(await issueSession(env, user.id, userAgentOf(ctx)));
}

/**
 * POST /user/loginWithEmail {email, password}
 *
 * Go `UserService.LoginWithEmail`: the identity is looked up by address only
 * (not by provider), the password is checked and a session is issued. A missing
 * identity and a wrong password are the same 401 INVALID_CREDENTIALS.
 */
async function loginWithEmail(ctx: Ctx): Promise<Response> {
  const body = await requestBody<{ email?: string; password?: string }>(ctx);
  const email = typeof body.email === "string" ? body.email : "";
  const password = typeof body.password === "string" ? body.password : "";

  const identity = await findIdentity(ctx.env, email);
  if (identity === null) {
    throw new ApiError(401, "Invalid credentials", { code: "INVALID_CREDENTIALS" });
  }
  if (!(await verifyPassword(password, identity.password))) {
    throw new ApiError(401, "Invalid credentials", { code: "INVALID_CREDENTIALS" });
  }

  return json(await issueSession(ctx.env, identity.user, userAgentOf(ctx)));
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
  const user = await createSocialUser(ctx.env, name, claims.raw, PROVIDER.google, claims.sub);
  return json(await issueSession(ctx.env, user.id, userAgentOf(ctx)));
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
  const user = await createSocialUser(ctx.env, name, identityData, PROVIDER.apple, claims.sub);
  return json(await issueSession(ctx.env, user.id, userAgentOf(ctx)));
}

/**
 * First social login: create the user (active, no onboarding state — the Go code
 * reused `User{IsActive: true, Name: name}`) and the provider identity, which keeps
 * the ID token claims in its `data` column.
 */
async function createSocialUser(
  env: Env,
  name: string,
  claims: Record<string, unknown>,
  provider: typeof PROVIDER.google | typeof PROVIDER.apple,
  subject: string,
): Promise<User> {
  const userId = ksuid();
  const user = await createUser(env, { id: userId, isActive: true, name });
  await createIdentity(env, {
    provider,
    identity: subject,
    user: userId,
    password: "",
    data: claims,
  });
  return user;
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
