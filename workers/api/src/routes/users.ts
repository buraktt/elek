/**
 * Protected user account routes, ported from cmd/api/handler/user/*.go and
 * pkg/service/user.go.
 *
 * The Go handlers ran against one Mongo database per API instance; here every
 * user owns a database (`d1.ts`), so:
 *
 * - the caller's own rows (onboarding state, images, refresh tokens) are written
 *   to the caller's database through data/users.ts, data/images.ts;
 * - a *public* projection of another user is a cross-tenant read
 *   (`data/users-read.ts`, `readUser`), which costs one registry lookup and one
 *   D1 query — the reason `GET /user/{id}` and `GET /user/similar` are the two
 *   most expensive routes of the Worker;
 * - `followings`, `blocked_users`, `chats` and `votes` rows are owned by the user
 *   who created them, so the viewer's rows live in the viewer's database. Those
 *   collections belong to other route modules; this module only reads the few
 *   columns it needs, with the cost noted at each query.
 *
 * Rate limiting (Redis) and Sentry do not exist in the Worker (see
 * routes/auth.ts); the profile-image URLs replace the Go code's
 * `os.Getenv("S3_PUBLIC_URL") + "/" + path` with `publicObjectUrl`.
 */
import { ApiError, ksuid, nowMillis, type Env } from "../core.ts";
import { deleteTenant, queryAll, queryOne, tenantDatabaseOf, type Row } from "../d1.ts";
import { json, type Ctx, type Router } from "../http.ts";
import { presignPutUrl, publicObjectUrl, getVector, queryVectors } from "../services.ts";
import { ageFromBirthdate, participantsFromRow, type User } from "../rows.ts";
import { readUser, readUsers } from "../data/users-read.ts";
import { emptyOk, requestBody } from "./auth.ts";
import { createImage, markImageUploaded } from "../data/images.ts";
import {
  clearProfileImage,
  clearUserState,
  setProfileImage,
  updateCategories,
  updateCommunicationSettings,
  updateInfo,
} from "../data/users.ts";

/** Vectorize similarity floor of pkg/service/user.go `GetSimilarUsers` (0.2). */
export const SIMILAR_SCORE_THRESHOLD = 0.2;
/** Default page size of the `limit` query parameter when it is missing or not a number. */
export const DEFAULT_SIMILAR_LIMIT = 10;
/** S3 presigned upload lifetime of pkg/service/s3.go (15 minutes). */
export const UPLOAD_URL_TTL_SECONDS = 15 * 60;
/** Object key of a profile image, pkg/service/user.go `UploadImage`. */
export function profileImageKey(userId: string, imageId: string): string {
  return `user/${userId}/${imageId}.jpg`;
}

// --- response shapes -------------------------------------------------------
// The JSON bodies are the ones pkg/model/user.go tags produced. Mongo's omitempty
// semantics are kept: `birthday`, `profileImage` and `state` are left out when
// they are empty, every counter is always present.

/** model.MeResponse `birthday` when the birthdate is known. */
function birthdayOf(user: User): Record<string, string> {
  const birthdate = user.birthdate === undefined ? NaN : Date.parse(user.birthdate);
  if (user.birthdate === undefined || Number.isNaN(birthdate)) {
    return {};
  }
  return { birthday: new Date(birthdate).toISOString() };
}

/** The URL the clients load: S3_PUBLIC_URL + "/" + path, empty when there is no image. */
export function profileImageUrl(env: Env, path: string | undefined): string {
  if (path === undefined || path.length === 0) {
    return "";
  }
  return publicObjectUrl(env, path);
}

/** The full `MeResponse` (GET /user/me, updateCommunicationSettings). */
export function meResponse(user: User, env: Env): Record<string, unknown> {
  return {
    id: user.id,
    name: user.name,
    ...birthdayOf(user),
    categories: user.categories,
    ...(user.profileImage === undefined || user.profileImage.length === 0
      ? {}
      : { profileImage: profileImageUrl(env, user.profileImage) }),
    isProfileImageSafe: user.isProfileImageSafe,
    chatThreshold: user.chatThreshold,
    notifyOnPublish: user.notifyOnPublish,
    notifyOnFollow: user.notifyOnFollow,
    notifyOnReply: user.notifyOnReply,
    ...(user.state === undefined || user.state.length === 0 ? {} : { state: user.state }),
  };
}

/**
 * The short `MeResponse` of the two onboarding steps that build it by hand
 * (pkg/service/user.go UpdateCategories / UpdateInfo): only id, name, birthday,
 * categories and, for UpdateInfo, the state. No profile image or counters.
 */
export function onboardingResponse(user: User, withState: boolean): Record<string, unknown> {
  return {
    id: user.id,
    name: user.name,
    ...birthdayOf(user),
    categories: user.categories,
    ...(withState && user.state !== undefined && user.state.length > 0 ? { state: user.state } : {}),
  };
}

/**
 * The communication-settings response keeps the *stored* path of the profile
 * image, not the public URL — the Go service returned `updatedUser.ProfileImage`
 * while the Me handler prefixed it with S3_PUBLIC_URL. Kept as is.
 */
export function communicationSettingsResponse(user: User): Record<string, unknown> {
  return {
    id: user.id,
    name: user.name,
    ...birthdayOf(user),
    categories: user.categories,
    ...(user.profileImage === undefined || user.profileImage.length === 0
      ? {}
      : { profileImage: user.profileImage }),
    isProfileImageSafe: user.isProfileImageSafe,
    chatThreshold: user.chatThreshold,
    notifyOnPublish: user.notifyOnPublish,
    notifyOnFollow: user.notifyOnFollow,
    notifyOnReply: user.notifyOnReply,
    ...(user.state === undefined || user.state.length === 0 ? {} : { state: user.state }),
  };
}

/** model.UserResponse: the public projection of a user in a list of people. */
export function userResponse(user: User, viewerId: string, env: Env): Record<string, unknown> {
  const image = visibleProfileImage(user, viewerId, env);
  return {
    id: user.id,
    name: user.name,
    age: ageFromBirthdate(user.birthdate),
    ...(image.length === 0 ? {} : { profileImage: image }),
  };
}

/**
 * pkg/util/database.go `ProfileImage`: the owner always sees their own image, the
 * bucket serves everybody else's only when it was flagged safe.
 */
export function visibleProfileImage(user: User, viewerId: string, env: Env): string {
  if (user.id === viewerId) {
    return profileImageUrl(env, user.profileImage);
  }
  if (!user.isProfileImageSafe) {
    return "";
  }
  return profileImageUrl(env, user.profileImage);
}

// --- request validation ----------------------------------------------------

/** Go `time.Parse(time.RFC3339, …)`; fractional seconds are optional, an offset is required. */
const RFC3339_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;

/** The birthdate as unix milliseconds, or null when it is not an RFC 3339 timestamp. */
export function parseBirthdate(value: unknown): number | null {
  if (typeof value !== "string" || !RFC3339_PATTERN.test(value)) {
    return null;
  }
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? null : parsed;
}

/**
 * pkg/service/user.go UpdateInfo's age check: whole years between the birthdate
 * and `now`, counted from the day of the year (so a birthday later this year does
 * not count yet).
 */
export function yearsSince(birthdateMillis: number, now: Date = new Date()): number {
  const born = new Date(birthdateMillis);
  let age = now.getUTCFullYear() - born.getUTCFullYear();
  const dayOfYear = (date: Date): number => {
    const start = Date.UTC(date.getUTCFullYear(), 0, 1);
    return Math.floor((date.getTime() - start) / 86_400_000);
  };
  if (dayOfYear(now) < dayOfYear(born)) {
    age -= 1;
  }
  return age;
}

/** Go `strconv.ParseUint(limit, 10, 64)` with a fallback to 10 on any parse error. */
export function parseSimilarLimit(raw: string | null): number {
  if (raw === null || !/^\d+$/.test(raw)) {
    return DEFAULT_SIMILAR_LIMIT;
  }
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return DEFAULT_SIMILAR_LIMIT;
  }
  return Math.min(parsed, Number.MAX_SAFE_INTEGER);
}

/** One vote of a user, reduced to the two ids the similarity ratio needs. */
export interface VoteChoice {
  question: string;
  choice: string;
}

/**
 * pkg/data/vote.go `GetSimilarity` as one pass over two vote lists: the ratio of
 * questions both users answered *and* answered the same way, in percent. Zero
 * mutual questions gives 0, which the Go model then omits from the JSON
 * (`similarity,omitempty`).
 */
export function similarityPercentage(current: VoteChoice[], other: VoteChoice[]): number {
  const mine = new Map<string, string>();
  for (const vote of current) {
    if (vote.choice.length > 0 && !mine.has(vote.question)) {
      mine.set(vote.question, vote.choice);
    }
  }
  let mutualQuestions = 0;
  let mutualChoices = 0;
  const seen = new Set<string>();
  for (const vote of other) {
    if (vote.choice.length === 0 || seen.has(vote.question)) {
      continue;
    }
    seen.add(vote.question);
    const mineChoice = mine.get(vote.question);
    if (mineChoice === undefined) {
      continue;
    }
    mutualQuestions += 1;
    if (mineChoice === vote.choice) {
      mutualChoices += 1;
    }
  }
  return mutualQuestions === 0 ? 0 : (mutualChoices / mutualQuestions) * 100;
}

// --- routes ----------------------------------------------------------------

export function registerUsers(router: Router): void {
  router.get("/user/me", me);
  router.post("/user/updateCategories", updateCategoriesRoute);
  router.post("/user/updateInfo", updateInfoRoute);
  router.post("/user/updateCommunicationSettings", updateCommunicationSettingsRoute);
  router.post("/user/uploadImage", uploadImage);
  router.post("/user/finalizeUploadImage", finalizeUploadImage);
  router.post("/user/removeProfileImage", removeProfileImage);
  router.get("/user/similar", similar);
  router.get("/user/{id}", getUser);
  router.delete("/user/deleteAccount", deleteAccount);
}

/** The caller's own database; 404 when the tenant was never provisioned. */
async function ownDatabase(env: Env, userId: string): Promise<string> {
  return tenantDatabaseOf(env, userId);
}

/**
 * The row of an authenticated caller that owns a tenant but no user row: a
 * deleted account whose access token is still valid. The Go handlers panicked on
 * the nil user (500); a 404 is the honest answer.
 */
const MISSING_USER = "User not found";

/** GET /user/me */
async function me(ctx: Ctx): Promise<Response> {
  const user = await readUser(ctx.env, ctx.userId);
  if (user === null) {
    throw new ApiError(404, MISSING_USER);
  }
  return json(meResponse(user, ctx.env));
}

/**
 * POST /user/updateCategories {categories, isOnboarding}
 *
 * Go `UserService.UpdateCategories`: store the categories, move the onboarding
 * state to "communicationPreferences" when this is the onboarding step and
 * answer the short MeResponse. The Go code also dropped the Redis filters cache
 * in a goroutine; without Redis there is nothing to invalidate.
 */
async function updateCategoriesRoute(ctx: Ctx): Promise<Response> {
  const body = await requestBody<{ categories?: unknown; isOnboarding?: unknown }>(ctx);
  const categories = Array.isArray(body.categories) ? body.categories.map((item) => String(item)) : [];
  const isOnboarding = body.isOnboarding === true;

  const databaseId = await ownDatabase(ctx.env, ctx.userId);
  const user = await updateCategories(ctx.env, databaseId, ctx.userId, categories, isOnboarding);
  if (user === null) {
    throw new ApiError(500, MISSING_USER);
  }
  return json(onboardingResponse(user, false));
}

/**
 * POST /user/updateInfo {name, birthdate}
 *
 * Go `UserService.UpdateInfo`: parse the birthdate (400 INVALID_BIRTHDATE_FORMAT),
 * require 18 years (400 USER_TOO_YOUNG), store name + birthdate, set the state to
 * "categories".
 */
async function updateInfoRoute(ctx: Ctx): Promise<Response> {
  const body = await requestBody<{ name?: unknown; birthdate?: unknown }>(ctx);
  const name = typeof body.name === "string" ? body.name : "";

  const birthdateMillis = parseBirthdate(body.birthdate);
  if (birthdateMillis === null) {
    throw new ApiError(400, "Invalid birthdate format", { code: "INVALID_BIRTHDATE_FORMAT" });
  }
  if (yearsSince(birthdateMillis) < 18) {
    throw new ApiError(400, "User must be 18 or older", { code: "USER_TOO_YOUNG" });
  }

  const databaseId = await ownDatabase(ctx.env, ctx.userId);
  const user = await updateInfo(ctx.env, databaseId, ctx.userId, name, birthdateMillis);
  if (user === null) {
    throw new ApiError(500, MISSING_USER);
  }
  return json(onboardingResponse(user, true));
}

/**
 * POST /user/updateCommunicationSettings
 * {chatThreshold, notifyOnPublish, notifyOnFollow, notifyOnReply, isOnboarding}
 *
 * Go `UserService.UpdateCommunicationSettings`: 0..100 for the threshold
 * (400 INVALID_CHAT_THRESHOLD), store the settings and, on the onboarding step,
 * clear the state (that is what ends onboarding).
 */
async function updateCommunicationSettingsRoute(ctx: Ctx): Promise<Response> {
  const body = await requestBody<{
    chatThreshold?: unknown;
    notifyOnPublish?: unknown;
    notifyOnFollow?: unknown;
    notifyOnReply?: unknown;
    isOnboarding?: unknown;
  }>(ctx);

  const chatThreshold = typeof body.chatThreshold === "number" ? Math.trunc(body.chatThreshold) : 0;
  if (chatThreshold < 0 || chatThreshold > 100) {
    throw new ApiError(400, "Chat threshold must be between 0 and 100", { code: "INVALID_CHAT_THRESHOLD" });
  }

  const databaseId = await ownDatabase(ctx.env, ctx.userId);
  let user = await updateCommunicationSettings(ctx.env, databaseId, ctx.userId, {
    chatThreshold,
    notifyOnPublish: body.notifyOnPublish === true,
    notifyOnFollow: body.notifyOnFollow === true,
    notifyOnReply: body.notifyOnReply === true,
  });
  if (user === null) {
    throw new ApiError(500, MISSING_USER);
  }
  if (body.isOnboarding === true) {
    // `{"state": null}` plus a re-read, exactly like the Go service.
    user = (await clearUserState(ctx.env, databaseId, ctx.userId)) ?? user;
  }
  return json(communicationSettingsResponse(user));
}

/**
 * POST /user/uploadImage (no body)
 *
 * Go `UserService.UploadImage`: insert a pending image row and presign an S3 PUT
 * for it. The client uploads straight to S3 and then finalizes.
 */
async function uploadImage(ctx: Ctx): Promise<Response> {
  const databaseId = await ownDatabase(ctx.env, ctx.userId);
  const imageId = ksuid();
  const key = profileImageKey(ctx.userId, imageId);

  await createImage(ctx.env, databaseId, { id: imageId, createdBy: ctx.userId, path: key });
  const signedUrl = await presignPutUrl(ctx.env, key, UPLOAD_URL_TTL_SECONDS);
  return json({ id: imageId, signedUrl });
}

/**
 * POST /user/finalizeUploadImage {imageId}
 *
 * Go `UserService.FinalizeUploadImage`: mark the image uploaded and stamp it,
 * point the profile at it with the moderation verdict, and answer the public URL.
 * The Go code also published a `createThumbnail` queue message; the Worker has no
 * queue binding, so thumbnails are not generated.
 */
async function finalizeUploadImage(ctx: Ctx): Promise<Response> {
  const body = await requestBody<{ imageId?: unknown }>(ctx);
  const imageId = typeof body.imageId === "string" ? body.imageId : "";

  const databaseId = await ownDatabase(ctx.env, ctx.userId);
  const image = await markImageUploaded(ctx.env, databaseId, {
    id: imageId,
    createdBy: ctx.userId,
    uploadedAt: nowMillis(),
  });
  if (image === null) {
    // Mongo answered the FindOneAndUpdate miss with ErrNoDocuments, which the Go
    // handler turned into a 500.
    throw new ApiError(500, "Image not found");
  }

  await setProfileImage(ctx.env, databaseId, ctx.userId, image.path, image.isSafe);
  return json({
    profileImage: publicObjectUrl(ctx.env, image.path),
    isProfileImageSafe: image.isSafe,
  });
}

/** POST /user/removeProfileImage (no body): 200 with no body, like the Go handler. */
async function removeProfileImage(ctx: Ctx): Promise<Response> {
  const databaseId = await ownDatabase(ctx.env, ctx.userId);
  await clearProfileImage(ctx.env, databaseId, ctx.userId);
  return emptyOk();
}

/**
 * GET /user/similar?limit=N
 *
 * Go `UserService.GetSimilarUsers`: read the caller's vote vector from
 * Vectorize, search it (0.2 floor, the Go code asked for limit+1 so its own
 * vector does not eat a slot) and answer the public projections in match order.
 * No vector means no similar users — an empty array, not an error.
 */
async function similar(ctx: Ctx): Promise<Response> {
  const limit = parseSimilarLimit(ctx.query.get("limit"));
  const vectors = await getVector(ctx.env, "users", [ctx.userId]);
  const vector = vectors.get(ctx.userId);
  if (vector === undefined) {
    return json([]);
  }

  const matches = await queryVectors(ctx.env, "users", vector, limit + 1);
  const ids: string[] = [];
  for (const match of matches) {
    if (match.id === ctx.userId || match.score < SIMILAR_SCORE_THRESHOLD) {
      continue;
    }
    if (ids.length >= limit) {
      break;
    }
    ids.push(match.id);
  }
  if (ids.length === 0) {
    return json([]);
  }

  // One registry lookup and one query per similar user: the cost of one database
  // per user. `readUsers` runs them in parallel.
  const users = await readUsers(ctx.env, ids);
  const response: Array<Record<string, unknown>> = [];
  for (const id of ids) {
    const user = users.get(id);
    if (user !== undefined) {
      response.push(userResponse(user, ctx.userId, ctx.env));
    }
  }
  return json(response);
}

/**
 * GET /user/{id} — model.UserProfile.
 *
 * Go `UserService.GetUser`: a blocked caller gets the same 404 as a missing user,
 * the profile carries the public projection, the counters and "does the caller
 * follow this user". For somebody else's profile it also carries the vote
 * similarity and the id of the direct chat, both with errors ignored.
 *
 * Cost of the cross-tenant reads: `readUser` (registry + 1 query in the *target*
 * database) plus, in the *caller's* database, the block check, the follow row,
 * the chat scan and the caller's votes, plus the target's votes for the
 * similarity ratio. Nothing is cached; the Go code cached the similarity in Redis
 * for an hour and there is no Redis here.
 */
async function getUser(ctx: Ctx): Promise<Response> {
  const { env } = ctx;
  const targetId = ctx.params.id ?? "";
  const callerId = ctx.userId;
  if (targetId.length === 0) {
    throw new ApiError(404, "User not found", { code: "USER_NOT_FOUND" });
  }

  const callerDatabaseId = await ownDatabase(env, callerId);
  const [blocked, user] = await Promise.all([
    isBlocked(env, callerDatabaseId, callerId, targetId),
    readUser(env, targetId),
  ]);
  if (user === null || blocked) {
    throw new ApiError(404, "User not found", { code: "USER_NOT_FOUND" });
  }

  const profileImage = visibleProfileImage(user, callerId, env);
  const response: Record<string, unknown> = {
    id: user.id,
    name: user.name,
    age: ageFromBirthdate(user.birthdate),
    ...(profileImage.length === 0 ? {} : { profileImage }),
    comments: user.comments,
    likes: user.likes,
    dislikes: user.dislikes,
    // The Mongo aggregation read `votes` off the user document, which never had
    // one: the counter was always 0.
    votes: 0,
    isFollowing: await isFollowing(env, callerDatabaseId, callerId, targetId),
  };

  if (callerId !== "" && callerId !== targetId) {
    const [similarity, chatId] = await Promise.all([
      voteSimilarity(env, callerId, callerDatabaseId, targetId),
      directChatId(env, callerDatabaseId, callerId, targetId),
    ]);
    // model.UserProfile: both fields are omitempty in Go.
    if (similarity !== null && similarity !== 0) {
      response.similarity = similarity;
    }
    if (chatId !== null) {
      response.chatId = chatId;
    }
  }

  // "If the current user requested their own profile, set similarity to 100."
  if (callerId === targetId) {
    response.similarity = 100;
  }

  return json(response);
}

/**
 * DELETE /user/deleteAccount
 *
 * Go `UserService.DeleteAccount` deleted the user document and published a
 * `deleteUserData` job for the rest. Everything of a user — row, identities,
 * refresh tokens, votes, chats, images — lives in the user's own tenant database,
 * so dropping the database is the whole job (`deleteTenant`), and there is no
 * queue to publish to. The access token stays valid until it expires (5 minutes);
 * there is no token blocklist to add it to.
 */
async function deleteAccount(ctx: Ctx): Promise<Response> {
  await deleteTenant(ctx.env, ctx.userId);
  return new Response(null, { status: 204 });
}

// --- helpers that read other route modules' tables -------------------------
// The blocked_users, followings, chats and votes tables belong to the blocked
// users, following, chat and vote routes; these are the three questions the Go
// user service asked of them, kept read-only and local so this module does not
// depend on another route module's internals.

/** pkg/data/blocked_user.go `IsBlocked`, in the blocker's database. */
export async function isBlocked(
  env: Env,
  callerDatabaseId: string,
  callerId: string,
  targetId: string,
): Promise<boolean> {
  const row = await queryOne<Row>(
    env,
    callerDatabaseId,
    "SELECT id FROM blocked_users WHERE user_id = ? AND blocked_user_id = ? LIMIT 1",
    [callerId, targetId],
  );
  return row !== null;
}

/** The followings lookup of the Go `GetUserProfile` aggregation, in the follower's database. */
export async function isFollowing(
  env: Env,
  callerDatabaseId: string,
  callerId: string,
  targetId: string,
): Promise<boolean> {
  const row = await queryOne<Row>(
    env,
    callerDatabaseId,
    "SELECT id FROM followings WHERE user_id = ? AND parent_id = ? LIMIT 1",
    [callerId, targetId],
  );
  return row !== null;
}

/**
 * pkg/data/chat.go `GetByParticipants([currentUserId, id])` — the direct chat of
 * two users. The rows live in the caller's database; SQLite cannot search the
 * JSON participants column for two ids without `json_each`, so the caller's chats
 * are filtered in the Worker. Cost: one query returning the caller's chat ids.
 */
export async function directChatId(
  env: Env,
  callerDatabaseId: string,
  callerId: string,
  targetId: string,
): Promise<string | null> {
  const rows = await queryAll<Row>(env, callerDatabaseId, "SELECT id, participants FROM chats");
  for (const row of rows) {
    const participants = participantsFromRow(row.participants);
    const ids = new Set(participants.map((participant) => participant.userId));
    if (ids.has(callerId) && ids.has(targetId)) {
      return String(row.id);
    }
  }
  return null;
}

/** The votes of one user that carry a choice, from their own database. */
async function votesOf(env: Env, databaseId: string, userId: string): Promise<VoteChoice[]> {
  const rows = await queryAll<Row>(
    env,
    databaseId,
    "SELECT question_id, choice_id FROM votes WHERE user_id = ? AND choice_id IS NOT NULL AND choice_id <> ''",
    [userId],
  );
  return rows.map((row) => ({ question: String(row.question_id), choice: String(row.choice_id) }));
}

/**
 * pkg/data/vote.go `GetSimilarity` over two tenant databases. The Go aggregation
 * matched the votes of both users inside one collection; the rows are now split
 * per owner, so both lists are read and compared here. Errors are ignored (the
 * service did the same, it just left the field out).
 */
export async function voteSimilarity(
  env: Env,
  callerId: string,
  callerDatabaseId: string,
  targetId: string,
): Promise<number | null> {
  try {
    const targetDatabaseId = await ownDatabase(env, targetId);
    const [mine, theirs] = await Promise.all([
      votesOf(env, callerDatabaseId, callerId),
      votesOf(env, targetDatabaseId, targetId),
    ]);
    return similarityPercentage(mine, theirs);
  } catch {
    return null;
  }
}
