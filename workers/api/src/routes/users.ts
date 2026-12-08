/**
 * Protected user account routes, ported from cmd/api/handler/user/*.go and
 * pkg/service/user.go.
 *
 * Every user's rows live in the shared data database, so:
 *
 * - the caller's own rows (onboarding state, images, refresh tokens) are written
 *   through data/users.ts and data/images.ts;
 * - a *public* projection of another user is a read of `users` (`readUser`), which
 *   is why `GET /user/{id}` and `GET /user/similar` are the two most expensive
 *   routes of the Worker;
 * - `followings`, `blocked_users`, `chats` and `votes` belong to other route modules;
 *   this module only reads the few columns it needs, with the cost noted at each query.
 *
 * Rate limiting (Redis) and Sentry do not exist in the Worker (see
 * routes/auth.ts); the profile-image URLs replace the Go code's
 * `os.Getenv("S3_PUBLIC_URL") + "/" + path` with `publicObjectUrl`.
 */
import { ApiError, ksuid, nowMillis, type Env } from "../core.ts";
import { queryAll, queryOne, type Row } from "../d1.ts";
import { json, type Ctx, type Router } from "../http.ts";
import { createThumbnail, deleteUserObjects, presignPutUrl, publicObjectUrl } from "../services.ts";
import { APPLE_REFRESH_TOKEN_KEY, appleCredentials, revokeRefreshToken } from "../apple.ts";
import { findIdentitiesByUser, PROVIDER } from "../data/identities.ts";
import { ageFromBirthdate, participantsFromRow, type User } from "../rows.ts";
import { readUser, readUsers } from "../data/users-read.ts";
import { isBlocked } from "../data/blocked-users.ts";
import { voteCountersOf } from "../data/votes.ts";
import { cachedSimilarUserIds } from "../data/similar-users.ts";
import { emptyOk, requestBody } from "./auth.ts";
import { createImage, findImagesByCreator, markImageUploaded, setImageThumbnail } from "../data/images.ts";
import {
  clearProfileImage,
  clearUserState,
  completeProfile,
  deleteUserRows,
  setProfileImage,
  updateCategories,
  updateCommunicationSettings,
  updateInfo,
} from "../data/users.ts";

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
  router.post("/user/completeProfile", completeProfileRoute);
  router.post("/user/updateCommunicationSettings", updateCommunicationSettingsRoute);
  router.post("/user/uploadImage", uploadImage);
  router.post("/user/finalizeUploadImage", finalizeUploadImage);
  router.post("/user/removeProfileImage", removeProfileImage);
  router.get("/user/similar", similar);
  router.get("/user/{id}", getUser);
  router.delete("/user/deleteAccount", deleteAccount);
}

/**
 * The row of an authenticated caller that has no user row: a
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

  const user = await updateCategories(ctx.env, ctx.userId, categories, isOnboarding);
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

  const user = await updateInfo(ctx.env, ctx.userId, name, birthdateMillis);
  if (user === null) {
    throw new ApiError(500, MISSING_USER);
  }
  return json(onboardingResponse(user, true));
}

/** Longest display name the profile step accepts. */
export const MAX_NAME_LENGTH = 60;

/**
 * POST /user/completeProfile {name}
 *
 * The profile step after the first social login: the client prefilled the name
 * from the provider and may have uploaded a photo through uploadImage /
 * finalizeUploadImage. Stores the trimmed name (400 INVALID_NAME when it is empty
 * or longer than MAX_NAME_LENGTH) and ends the "profile" state. Answers the full
 * MeResponse.
 */
async function completeProfileRoute(ctx: Ctx): Promise<Response> {
  const body = await requestBody<{ name?: unknown }>(ctx);
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (name.length === 0 || name.length > MAX_NAME_LENGTH) {
    throw new ApiError(400, "Invalid name", { code: "INVALID_NAME" });
  }

  const user = await completeProfile(ctx.env, ctx.userId, name);
  if (user === null) {
    throw new ApiError(500, MISSING_USER);
  }
  return json(meResponse(user, ctx.env));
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

  let user = await updateCommunicationSettings(ctx.env, ctx.userId, {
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
    user = (await clearUserState(ctx.env, ctx.userId)) ?? user;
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
  const imageId = ksuid();
  const key = profileImageKey(ctx.userId, imageId);

  // Presign first: a storage that is not configured must not leave a pending row behind.
  const signedUrl = await presignPutUrl(ctx.env, key, UPLOAD_URL_TTL_SECONDS);
  await createImage(ctx.env, { id: imageId, createdBy: ctx.userId, path: key });
  return json({ id: imageId, signedUrl });
}

/**
 * POST /user/finalizeUploadImage {imageId}
 *
 * Go `UserService.FinalizeUploadImage`: mark the image uploaded and stamp it,
 * point the profile at it with the moderation verdict, and answer the public URL.
 * The Go code published a `createThumbnail` queue message; the Worker makes the
 * thumbnail (`<name>_t.<ext>`) inline with the Images binding. It is best effort:
 * without the binding or when resizing fails, the upload still succeeds.
 */
async function finalizeUploadImage(ctx: Ctx): Promise<Response> {
  const body = await requestBody<{ imageId?: unknown }>(ctx);
  const imageId = typeof body.imageId === "string" ? body.imageId : "";

  const image = await markImageUploaded(ctx.env, {
    id: imageId,
    createdBy: ctx.userId,
    uploadedAt: nowMillis(),
  });
  if (image === null) {
    // Mongo answered the FindOneAndUpdate miss with ErrNoDocuments, which the Go
    // handler turned into a 500.
    throw new ApiError(500, "Image not found");
  }

  await setProfileImage(ctx.env, ctx.userId, image.path, image.isSafe);
  const thumbnailPath = await createThumbnail(ctx.env, image.path);
  if (thumbnailPath !== null) {
    await setImageThumbnail(ctx.env, image.id, thumbnailPath);
  }
  return json({
    profileImage: publicObjectUrl(ctx.env, image.path),
    isProfileImageSafe: image.isSafe,
  });
}

/** POST /user/removeProfileImage (no body): 200 with no body, like the Go handler. */
async function removeProfileImage(ctx: Ctx): Promise<Response> {
  await clearProfileImage(ctx.env, ctx.userId);
  return emptyOk();
}

/**
 * GET /user/similar?limit=N
 *
 * Go `UserService.GetSimilarUsers` ranked every user by the cosine similarity of
 * a hashed vote vector. The vector is gone (see data/similar-users.ts): the
 * candidates are the users who gave the same answers to the caller's rarest
 * questions, most shared answers first, and the answer is their public
 * projections in that order. A caller without answers gets an empty array, not
 * an error.
 */
async function similar(ctx: Ctx): Promise<Response> {
  const limit = parseSimilarLimit(ctx.query.get("limit"));
  const ids = await cachedSimilarUserIds(ctx.env, ctx.userId, limit, ctx.url.origin);
  if (ids.length === 0) {
    return json([]);
  }

  // One read of `users` for all similar users, in one query.
  // `readUsers` batches the ids.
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
 * Cost: `readUser` (one query) plus, in the caller's data, the block check, the follow
 * row, the chat lookup and the votes of both users for the similarity ratio. Nothing is
 * cached; the Go code cached the similarity in Redis for an hour and there is no Redis here.
 */
async function getUser(ctx: Ctx): Promise<Response> {
  const { env } = ctx;
  const targetId = ctx.params.id ?? "";
  const callerId = ctx.userId;
  if (targetId.length === 0) {
    throw new ApiError(404, "User not found", { code: "USER_NOT_FOUND" });
  }

  const [blocked, user] = await Promise.all([
    isBlocked(env, callerId, targetId),
    readUser(env, targetId),
  ]);
  if (user === null || blocked) {
    throw new ApiError(404, "User not found", { code: "USER_NOT_FOUND" });
  }

  const profileImage = visibleProfileImage(user, callerId, env);
  // The Go document carried `votes`/`skips` counters the vote repository moved
  // on the first answer; the same numbers are the user's vote rows with and
  // without a choice.
  const [following, counters] = await Promise.all([
    isFollowing(env, callerId, targetId),
    voteCountersOf(env, targetId),
  ]);
  const response: Record<string, unknown> = {
    id: user.id,
    name: user.name,
    age: ageFromBirthdate(user.birthdate),
    ...(profileImage.length === 0 ? {} : { profileImage }),
    comments: user.comments,
    likes: user.likes,
    dislikes: user.dislikes,
    votes: counters.votes,
    isFollowing: following,
  };

  if (callerId !== "" && callerId !== targetId) {
    const [similarity, chatId] = await Promise.all([
      voteSimilarity(env, callerId, targetId),
      directChatId(env, callerId, targetId),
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
 * `deleteUserData` job for the rest. Here the cleanup runs inline, in this order:
 *
 * 1. the user's uploaded objects are deleted from the bucket (`user/<id>/…` plus
 *    the paths the `images` rows and the profile record);
 * 2. the Apple refresh token of a Sign in with Apple identity is revoked, which
 *    removes the app from the user's Apple ID settings (App Store guideline 5.1.1(v));
 * 3. the user's rows are deleted from the shared data database in one batch
 *    (`deleteUserRows`).
 *
 * The external steps run first and fail the request (502) when they fail, while the
 * account is still intact, so the client can simply retry; both steps are idempotent.
 * The access token stays valid until it expires (5 minutes); there is no token
 * blocklist to add it to.
 */
async function deleteAccount(ctx: Ctx): Promise<Response> {
  const user = await readUser(ctx.env, ctx.userId);
  if (user === null) {
    throw new ApiError(404, "User not found", { code: "USER_NOT_FOUND" });
  }

  const images = await findImagesByCreator(ctx.env, ctx.userId);
  const keys = images.flatMap((image) => [image.path, image.thumbnailPath ?? ""]);
  if (user.profileImage !== undefined && !user.profileImage.includes("://")) {
    keys.push(user.profileImage);
  }
  await deleteUserObjects(ctx.env, ctx.userId, keys);

  await revokeAppleLogin(ctx);

  await deleteUserRows(ctx.env, ctx.userId);
  return new Response(null, { status: 204 });
}

/** Revoke the stored Apple refresh token of the caller, when there is one. */
async function revokeAppleLogin(ctx: Ctx): Promise<void> {
  const identities = await findIdentitiesByUser(ctx.env, ctx.userId);
  for (const identity of identities) {
    if (identity.provider !== PROVIDER.apple) {
      continue;
    }
    const token = identity.data?.[APPLE_REFRESH_TOKEN_KEY];
    if (typeof token !== "string" || token.length === 0) {
      console.warn(`apple: no refresh token stored for user ${ctx.userId}; the Apple login stays listed until the next login stores one`);
      continue;
    }
    if (appleCredentials(ctx.env) === null) {
      console.warn("apple: APPLE_TEAM_ID, APPLE_KEY_ID or APPLE_PRIVATE_KEY is not configured; the Apple login is not revoked");
      continue;
    }
    try {
      await revokeRefreshToken(ctx.env, token);
    } catch (error) {
      console.error("apple: revoking the refresh token failed", error);
      throw new ApiError(502, "Could not revoke the Apple login, try again");
    }
  }
}

// --- helpers that read other route modules' tables -------------------------
// The followings and chats tables belong to the following and chat routes; these are
// the questions the Go user service asked of them, kept read-only and local so this
// module does not depend on another route module's internals.

/** The followings lookup of the Go `GetUserProfile` aggregation. */
async function isFollowing(env: Env, callerId: string, targetId: string): Promise<boolean> {
  const row = await queryOne<Row>(
    env,
    "SELECT id FROM followings WHERE user_id = ? AND parent_id = ? LIMIT 1",
    [callerId, targetId],
  );
  return row !== null;
}

/**
 * pkg/data/chat.go `GetByParticipants([currentUserId, id])` — the direct chat of two
 * users. The participants column is JSON, so a LIKE narrows the chats and the two ids
 * are then matched exactly in the Worker.
 */
async function directChatId(env: Env, callerId: string, targetId: string): Promise<string | null> {
  const rows = await queryAll<Row>(
    env,
    "SELECT id, participants FROM chats WHERE participants LIKE ? AND participants LIKE ?",
    [`%${callerId}%`, `%${targetId}%`],
  );
  for (const row of rows) {
    const ids = new Set(participantsFromRow(row.participants).map((participant) => participant.userId));
    if (ids.has(callerId) && ids.has(targetId)) {
      return String(row.id);
    }
  }
  return null;
}

/** The votes of one user that carry a choice. */
async function votesOf(env: Env, userId: string): Promise<VoteChoice[]> {
  const rows = await queryAll<Row>(
    env,
    "SELECT question_id, choice_id FROM votes WHERE user_id = ? AND choice_id IS NOT NULL AND choice_id <> ''",
    [userId],
  );
  return rows.map((row) => ({ question: String(row.question_id), choice: String(row.choice_id) }));
}

/**
 * pkg/data/vote.go `GetSimilarity`. The Go aggregation matched the votes of both users
 * inside one collection; here both lists are read and compared. Errors are ignored (the
 * service did the same, it just left the field out).
 */
export async function voteSimilarity(env: Env, callerId: string, targetId: string): Promise<number | null> {
  try {
    const [mine, theirs] = await Promise.all([votesOf(env, callerId), votesOf(env, targetId)]);
    return similarityPercentage(mine, theirs);
  } catch {
    return null;
  }
}
