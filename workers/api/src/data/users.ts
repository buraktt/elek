/**
 * Writes and reads of the `users` row, and the deletion of everything a user owns.
 *
 * Every statement runs against the shared data database (`DATA_DB`). The reads of
 * other users live in `users-read.ts`.
 *
 * The Go implementation (pkg/data/user.go) used `findOneAndUpdate` with a
 * return-after option: every method answers with the row *after* the update and
 * reports a missing row as an error. D1 has no returning API here, so
 * `updateUser` re-reads the row and answers null when the update matched
 * nothing — the caller decides whether that is a 404 or a 500.
 */
import type { Env } from "../core.ts";
import { ksuid, nowMillis } from "../core.ts";
import { exec, queryOne, type Param } from "../d1.ts";
import { flag, USER_STATE, userFromRow, type User } from "../rows.ts";

const COLUMNS =
  "id, is_active, state, name, birthdate, categories, labels, likes, dislikes, comments, chats, " +
  "profile_image, is_profile_image_safe, chat_threshold, notify_on_publish, notify_on_follow, notify_on_reply";

// The counters and the profile image keep their column defaults (0 and ''), the
// same zero values a fresh Mongo document had.
const INSERT = `INSERT INTO users (id, is_active, state, name, birthdate, categories, labels, chats, ` +
  `chat_threshold, notify_on_publish, notify_on_follow, notify_on_reply, created_at, updated_at) ` +
  `VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

const SELECT_BY_ID = `SELECT ${COLUMNS} FROM users WHERE id = ? LIMIT 1`;

/**
 * Every table that holds rows of a user, children before parents, `users` last.
 * The column is the owner of the row. Chats are not listed: their participants are
 * a JSON column shared with the other participants.
 */
const OWNED_ROWS: ReadonlyArray<readonly [table: string, column: string]> = [
  ["messages", "sender_id"],
  ["comments", "created_by"],
  ["votes", "user_id"],
  ["reactions", "user_id"],
  ["followings", "user_id"],
  ["blocked_users", "user_id"],
  ["badges", "user_id"],
  ["images", "created_by"],
  ["device_tokens", "user_id"],
  ["refresh_tokens", "user_id"],
  ["identities", "user_id"],
  ["users", "id"],
];

export interface NewUser {
  /** Generated when omitted, like the Go repository's ksuid. */
  id?: string;
  isActive?: boolean;
  /** Onboarding state; the Go code sets "register" at registration. */
  state?: string | null;
  name?: string;
  birthdateMillis?: number | null;
  categories?: string[];
  chats?: string[];
  chatThreshold?: number;
  notifyOnPublish?: boolean;
  notifyOnFollow?: boolean;
  notifyOnReply?: boolean;
}

/** Insert one user row and answer it (the Go `UserRepository.Create`). */
export async function createUser(env: Env, input: NewUser = {}): Promise<User> {
  const id = input.id ?? ksuid();
  const now = nowMillis();
  const categories = JSON.stringify(input.categories ?? []);
  const chats = JSON.stringify(input.chats ?? []);
  await exec(env, INSERT, [
    id,
    flag(input.isActive ?? false),
    input.state ?? null,
    input.name ?? "",
    input.birthdateMillis ?? null,
    categories,
    JSON.stringify([]),
    chats,
    input.chatThreshold ?? 0,
    flag(input.notifyOnPublish ?? false),
    flag(input.notifyOnFollow ?? false),
    flag(input.notifyOnReply ?? false),
    now,
    now,
  ]);
  return {
    id,
    isActive: input.isActive ?? false,
    ...(input.state === undefined || input.state === null ? {} : { state: input.state }),
    name: input.name ?? "",
    categories: input.categories ?? [],
    likes: 0,
    dislikes: 0,
    comments: 0,
    chats: input.chats ?? [],
    isProfileImageSafe: false,
    chatThreshold: input.chatThreshold ?? 0,
    notifyOnPublish: input.notifyOnPublish ?? false,
    notifyOnFollow: input.notifyOnFollow ?? false,
    notifyOnReply: input.notifyOnReply ?? false,
  };
}

/**
 * The user row, or null when it does not exist — the Mongo `ErrNoDocuments`
 * answer. A miss is not an error.
 */
export async function findUser(env: Env, userId: string): Promise<User | null> {
  const row = await queryOne(env, SELECT_BY_ID, [userId]);
  return row === null ? null : userFromRow(row);
}

/**
 * The mutable columns of the user row. Only the provided fields are written, so
 * two concurrent updates of different onboarding steps do not clobber each
 * other (the Go code wrote `$set` maps the same way).
 */
export interface UserUpdate {
  name?: string;
  birthdateMillis?: number | null;
  categories?: string[];
  /** null clears the column (the Go `"state": nil` / onboarding cleanup). */
  state?: string | null;
  /** Empty string clears the column; the D1 column is NOT NULL DEFAULT ''. */
  profileImage?: string;
  isProfileImageSafe?: boolean;
  chatThreshold?: number;
  notifyOnPublish?: boolean;
  notifyOnFollow?: boolean;
  notifyOnReply?: boolean;
  /** Bump `updated_at`; the Go methods that set it explicitly. */
  touch?: boolean;
}

const COLUMN_OF: Record<keyof Omit<UserUpdate, "touch">, string> = {
  name: "name",
  birthdateMillis: "birthdate",
  categories: "categories",
  state: "state",
  profileImage: "profile_image",
  isProfileImageSafe: "is_profile_image_safe",
  chatThreshold: "chat_threshold",
  notifyOnPublish: "notify_on_publish",
  notifyOnFollow: "notify_on_follow",
  notifyOnReply: "notify_on_reply",
};

function encodeUserValue(field: keyof Omit<UserUpdate, "touch">, value: unknown): Param {
  switch (field) {
    case "categories":
      return JSON.stringify(value ?? []);
    case "isProfileImageSafe":
    case "notifyOnPublish":
    case "notifyOnFollow":
    case "notifyOnReply":
      return flag(value === true);
    default:
      return (value ?? null) as Param;
  }
}

/**
 * `$set` the provided columns, bump `updated_at` when asked, and answer the row
 * after the update; null when the user does not exist.
 */
export async function updateUser(env: Env, userId: string, update: UserUpdate): Promise<User | null> {
  const assignments: string[] = [];
  const params: Param[] = [];
  for (const [field, column] of Object.entries(COLUMN_OF) as Array<[keyof typeof COLUMN_OF, string]>) {
    if (!Object.hasOwn(update, field)) {
      continue;
    }
    assignments.push(`${column} = ?`);
    params.push(encodeUserValue(field, update[field]));
  }
  if (assignments.length === 0 && update.touch !== true) {
    return findUser(env, userId);
  }
  if (update.touch === true) {
    assignments.push("updated_at = ?");
    params.push(nowMillis());
  }
  params.push(userId);
  const changes = await exec(env, `UPDATE users SET ${assignments.join(", ")} WHERE id = ?`, params);
  if (changes === 0) {
    return null;
  }
  return findUser(env, userId);
}

/**
 * The categories step of onboarding (Go `UserRepository.UpdateCategories`):
 * store the categories and move the state to "communicationPreferences" when the
 * call is part of onboarding.
 */
export async function updateCategories(
  env: Env,
  userId: string,
  categories: string[],
  isOnboarding: boolean,
): Promise<User | null> {
  return updateUser(env, userId, {
    categories,
    touch: true,
    ...(isOnboarding ? { state: "communicationPreferences" } : {}),
  });
}

/** The name/birthdate step (Go `UserRepository.UpdateInfo`); state -> "categories". */
export async function updateInfo(
  env: Env,
  userId: string,
  name: string,
  birthdateMillis: number,
): Promise<User | null> {
  return updateUser(env, userId, {
    name,
    birthdateMillis,
    state: "categories",
    touch: true,
  });
}

/**
 * The profile step after the first social login: store the name and, when the
 * user is still in that step, clear the onboarding state. A user in another
 * state keeps it, so a rename never skips an onboarding step.
 */
export async function completeProfile(env: Env, userId: string, name: string): Promise<User | null> {
  const user = await updateUser(env, userId, { name, touch: true });
  if (user === null || user.state !== USER_STATE.profile) {
    return user;
  }
  return updateUser(env, userId, { state: null });
}

/** The communication settings step (Go `UserRepository.UpdateCommunicationSettings`). */
export async function updateCommunicationSettings(
  env: Env,
  userId: string,
  settings: {
    chatThreshold: number;
    notifyOnPublish: boolean;
    notifyOnFollow: boolean;
    notifyOnReply: boolean;
  },
): Promise<User | null> {
  return updateUser(env, userId, {
    chatThreshold: settings.chatThreshold,
    notifyOnPublish: settings.notifyOnPublish,
    notifyOnFollow: settings.notifyOnFollow,
    notifyOnReply: settings.notifyOnReply,
    touch: true,
  });
}

/** Clear the onboarding state once the last step is done (`{"state": null}`). */
export async function clearUserState(env: Env, userId: string): Promise<User | null> {
  return updateUser(env, userId, { state: null, touch: true });
}

/** Point the profile at an uploaded image (finalizeUploadImage). */
export async function setProfileImage(
  env: Env,
  userId: string,
  profileImage: string,
  isProfileImageSafe: boolean,
): Promise<User | null> {
  return updateUser(env, userId, {
    profileImage,
    isProfileImageSafe,
  });
}

/**
 * `{"profileImage": null, "isProfileImageSafe": false}` (removeProfileImage).
 * The Mongo document lost the field entirely; here the column is NOT NULL, so the
 * empty string is the "no image" value every reader treats as absent.
 */
export async function clearProfileImage(env: Env, userId: string): Promise<User | null> {
  return updateUser(env, userId, {
    profileImage: "",
    isProfileImageSafe: false,
  });
}

/**
 * Delete every row a user owns, in one D1 batch (which runs as a transaction).
 * The statements are ordered child tables first, so the foreign keys to `users`
 * are never violated.
 *
 * Rows that point *at* the user are deleted too, matching the Go
 * `deleteUserData` consumer: followings of the user as a parent, blocks where
 * they are the blocked side, and feed items that list them. Chats and messages
 * are kept, as in Go (they belong to both participants).
 */
export async function deleteUserRows(env: Env, userId: string): Promise<void> {
  const statements = OWNED_ROWS.filter(([table]) => table !== "users").map(([table, column]) =>
    env.DATA_DB.prepare(`DELETE FROM ${table} WHERE ${column} = ?`).bind(userId),
  );
  statements.push(
    env.DATA_DB.prepare("DELETE FROM followings WHERE parent_id = ?").bind(userId),
    env.DATA_DB.prepare("DELETE FROM blocked_users WHERE blocked_user_id = ?").bind(userId),
    env.DATA_DB
      .prepare(
        "DELETE FROM feed_items WHERE EXISTS " +
          "(SELECT 1 FROM json_each(feed_items.users) WHERE json_each.value = ?)",
      )
      .bind(userId),
    env.DATA_DB.prepare("DELETE FROM users WHERE id = ?").bind(userId),
  );
  await env.DATA_DB.batch(statements);
}
