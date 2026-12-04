/**
 * Source collections, their order, and the target tables.
 *
 * The order is the import order: a collection that another one references by a
 * foreign key comes first (`users` before `identities`, `chats` before
 * `messages`). `table` is the D1 table the rows land in; the database is decided
 * per document by `transform.mjs` (owner tenant, fan-out or control).
 */

export const COLLECTIONS = [
  { name: "users", table: "users", description: "product users; one tenant database and one registry row each" },
  { name: "identities", table: "identities", description: "login identities, in the user's own database" },
  { name: "refresh_tokens", table: "refresh_tokens", description: "session tokens, in the user's own database" },
  { name: "questions", table: "questions", description: "questions, in the creator's database" },
  { name: "votes", table: "votes", description: "votes, in the voter's database" },
  { name: "categories", table: "categories", description: "categories, copied into every tenant database" },
  { name: "reactions", table: "reactions", description: "reactions, in the reactor's database" },
  { name: "comments", table: "comments", description: "comments, in the author's database" },
  { name: "chats", table: "chats", description: "chats, in the creator's (first participant's) database" },
  { name: "messages", table: "messages", description: "messages, in the chat owner's database" },
  { name: "followings", table: "followings", description: "followings, in the follower's database" },
  { name: "blocked_users", table: "blocked_users", description: "blocks, in the blocker's database" },
  { name: "badges", table: "badges", description: "badges, in the holder's database" },
  { name: "device_tokens", table: "device_tokens", description: "push tokens, in the owner's database" },
  { name: "feed", table: "feed_items", description: "feed items, in the first entity's (author's) database" },
  { name: "images", table: "images", description: "image rows, in the uploader's database" },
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
 * Foreign-key dependencies that live in the same tenant database. Used for the
 * `--only` warning: omitting a dependency only works when the target databases
 * already hold its rows.
 */
export const TENANT_DEPENDENCIES = new Map([
  ["identities", ["users"]],
  ["refresh_tokens", ["users"]],
  ["votes", ["users", "questions"]],
  ["messages", ["chats"]],
  ["device_tokens", ["users"]],
]);

/** Order of the tables inside one tenant file; parents before children. */
export const TENANT_TABLE_RANK = new Map([
  ["users", 0],
  ["identities", 1],
  ["refresh_tokens", 2],
  ["device_tokens", 3],
  ["questions", 4],
  ["choices", 5],
  ["votes", 6],
  ["categories", 7],
  ["reactions", 8],
  ["comments", 9],
  ["chats", 10],
  ["messages", 11],
  ["followings", 12],
  ["blocked_users", 13],
  ["badges", 14],
  ["images", 15],
  ["feed_items", 16],
]);

/** Order of the tables inside `control.sql`. */
export const CONTROL_TABLE_RANK = new Map([
  ["tenants", 0],
  ["admin_users", 1],
  ["admin_sessions", 2],
]);
