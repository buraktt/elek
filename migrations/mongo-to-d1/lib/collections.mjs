/**
 * Source collections, their order, and the target tables.
 *
 * The order is the import order: a collection that another one references by a
 * foreign key comes first (`users` before `identities`, `chats` before
 * `messages`). `table` is the D1 table the rows land in: `data` for the shared
 * `elek-<env>-data` database, `control` for `elek-<env>-control`.
 */

export const COLLECTIONS = [
  { name: "users", table: "users", description: "product users" },
  { name: "identities", table: "identities", description: "login identities" },
  { name: "refresh_tokens", table: "refresh_tokens", description: "session tokens" },
  { name: "questions", table: "questions", description: "questions" },
  { name: "votes", table: "votes", description: "votes" },
  { name: "categories", table: "categories", description: "categories" },
  { name: "reactions", table: "reactions", description: "reactions" },
  { name: "comments", table: "comments", description: "comments" },
  { name: "chats", table: "chats", description: "chats" },
  { name: "messages", table: "messages", description: "chat messages" },
  { name: "followings", table: "followings", description: "followings" },
  { name: "blocked_users", table: "blocked_users", description: "blocks" },
  { name: "badges", table: "badges", description: "badges" },
  { name: "device_tokens", table: "device_tokens", description: "push tokens" },
  { name: "feed", table: "feed_items", description: "feed items" },
  { name: "images", table: "images", description: "image rows" },
  { name: "admin_users", table: "admin_users", description: "back-office accounts, in the control database" },
  { name: "admin_sessions", table: "admin_sessions", description: "back-office sessions, in the control database" },
];

export const COLLECTION_NAMES = COLLECTIONS.map((collection) => collection.name);

const COLLECTIONS_BY_NAME = new Map(COLLECTIONS.map((collection) => [collection.name, collection]));

/** `--only` accepts the source collection names of the Mongo database. */
export function collectionByName(name) {
  const alias = name === "feed_items" ? "feed" : name === "sessions" ? "admin_sessions" : name;
  return COLLECTIONS_BY_NAME.get(alias) ?? null;
}

/**
 * File aliases for `--input`: `mongoexport` users sometimes export the feed as
 * `feed_items` and the old admin stored sessions in `sessions`. The canonical
 * collection name still drives the mapping.
 */
export const FILE_ALIASES = new Map([
  ["feed", ["feed", "feed_items"]],
  ["admin_sessions", ["admin_sessions", "sessions"]],
]);

export function fileCandidates(name) {
  return FILE_ALIASES.get(name) ?? [name];
}

/**
 * Foreign-key dependencies. Used for the `--only` warning: omitting a
 * dependency only works when the data database already holds its rows.
 */
export const DEPENDENCIES = new Map([
  ["identities", ["users"]],
  ["refresh_tokens", ["users"]],
  ["votes", ["users", "questions"]],
  ["messages", ["chats"]],
  ["device_tokens", ["users"]],
]);

/** Order of the tables inside `data.sql`; parents before children. */
export const DATA_TABLE_RANK = new Map([
  ["users", 0],
  ["identities", 1],
  ["refresh_tokens", 2],
  ["device_tokens", 3],
  ["questions", 4],
  ["question_moderation", 5],
  ["choices", 6],
  ["votes", 7],
  ["categories", 8],
  ["reactions", 9],
  ["comments", 10],
  ["chats", 11],
  ["messages", 12],
  ["followings", 13],
  ["blocked_users", 14],
  ["badges", 15],
  ["images", 16],
  ["feed_items", 17],
]);

/** Order of the tables inside `control.sql`. */
export const CONTROL_TABLE_RANK = new Map([
  ["admin_users", 0],
  ["admin_sessions", 1],
]);
