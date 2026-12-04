/**
 * Chats, ported from pkg/data/chat.go and pkg/service/chat.go.
 *
 * A chat lives in the shared data database. Its participants are a JSON array in
 * `participants` (the user id and when each participant last opened the chat), so
 * membership is tested with `json_each`.
 *
 * `last_message_content` is written together with `last_message_id`, so the chat
 * list needs no second query for the last message text.
 */
import { ksuid, nowMillis, type Env } from "../core.ts";
import { exec, queryAll, queryOne, type Param, type Row } from "../d1.ts";
import { chatFromRow, type Chat } from "../rows.ts";

/** The columns of a chat row. */
export const CHAT_COLUMNS = "id, participants, created_at, updated_at, last_message_id, last_message_content";

/** The page size of pkg/data/chat.go `GetChats` (20 conversations). */
export const CHAT_PAGE_SIZE = 20;

/** Matches a chat row whose participants contain the user id bound as the one parameter. */
const PARTICIPANT_OF_CHAT =
  "EXISTS (SELECT 1 FROM json_each(chats.participants) WHERE json_extract(value, '$.userId') = ?)";

/**
 * What is stored in the `participants` JSON column: the ids and when each
 * participant last opened the chat (pkg/model/chat.go `Participant` without the
 * joined display data).
 */
interface StoredParticipant {
  userId: string;
  lastViewedAt?: string;
}

/** The chat row by id, with no participant check. */
export async function chatById(env: Env, chatId: string): Promise<Chat | null> {
  if (chatId.length === 0) {
    return null;
  }
  const row = await queryOne<Row>(env, `SELECT ${CHAT_COLUMNS} FROM chats WHERE id = ? LIMIT 1`, [chatId]);
  return row === null ? null : chatFromRow(row);
}

/**
 * pkg/data/chat.go `GetChat`: the chat by id *if the user participates*.
 * Go answered `mongo.ErrNoDocuments` for a chat of somebody else, which the
 * handler turned into 404 — the same answer as a chat that does not exist.
 */
export async function chatForUser(env: Env, chatId: string, userId: string): Promise<Chat | null> {
  if (chatId.length === 0) {
    return null;
  }
  const row = await queryOne<Row>(
    env,
    `SELECT ${CHAT_COLUMNS} FROM chats WHERE id = ? AND ${PARTICIPANT_OF_CHAT} LIMIT 1`,
    [chatId, userId],
  );
  return row === null ? null : chatFromRow(row);
}

/**
 * pkg/data/chat.go `GetChats`: the conversations of a user, most recently updated
 * first, `before` being a chat id (`_id < before`, as in Go).
 */
export async function chatsForUser(
  env: Env,
  userId: string,
  before: string | null,
  limit = CHAT_PAGE_SIZE,
): Promise<Chat[]> {
  const pageSize = Math.max(1, Math.trunc(limit));
  const params: Param[] = [userId];
  let sql = `SELECT ${CHAT_COLUMNS} FROM chats WHERE ${PARTICIPANT_OF_CHAT}`;
  if (before !== null && before.length > 0) {
    params.push(before);
    sql += " AND id < ?";
  }
  sql += ` ORDER BY updated_at DESC, id DESC LIMIT ${pageSize}`;
  const rows = await queryAll<Row>(env, sql, params);
  return rows.map(chatFromRow);
}

/** pkg/data/chat.go `GetByParticipants`: the direct chat of two users. */
export async function chatBetween(env: Env, userIds: string[]): Promise<Chat | null> {
  const wanted = userIds.filter((id) => id.length > 0);
  if (wanted.length === 0) {
    return null;
  }
  const row = await queryOne<Row>(
    env,
    `SELECT ${CHAT_COLUMNS} FROM chats WHERE ${wanted.map(() => PARTICIPANT_OF_CHAT).join(" AND ")} LIMIT 1`,
    wanted,
  );
  return row === null ? null : chatFromRow(row);
}

/** Insert a new chat (model.Chat `BeforeCreate`). */
export async function createChat(
  env: Env,
  input: { createdBy: string; with: string; now?: number },
): Promise<Chat> {
  const at = input.now ?? nowMillis();
  const participants: StoredParticipant[] = [
    { userId: input.createdBy, lastViewedAt: new Date(at).toISOString() },
    { userId: input.with },
  ];
  const id = ksuid();
  const createdAt = new Date(at).toISOString();
  const chat: Chat = {
    id,
    participants: participants.map((participant) => ({ ...participant, name: "" })),
    createdAt,
    updatedAt: createdAt,
  };
  await exec(
    env,
    "INSERT INTO chats (id, participants, created_at, updated_at, last_message_id, last_message_content) " +
      "VALUES (?, ?, ?, ?, ?, ?)",
    [chat.id, JSON.stringify(participants), at, at, null, null],
  );
  return chat;
}

/**
 * pkg/data/chat.go `CreateMessage`'s second half: point the chat at its newest
 * message and stamp `updatedAt`.
 */
export async function touchChat(
  env: Env,
  chatId: string,
  message: { id: string; content: string; createdAt: number },
): Promise<void> {
  await exec(env, "UPDATE chats SET last_message_id = ?, last_message_content = ?, updated_at = ? WHERE id = ?", [
    message.id,
    message.content,
    message.createdAt,
    chatId,
  ]);
}

/**
 * pkg/data/chat.go `UpdateLastViewedAt`: stamp the caller's participant entry.
 *
 * The participants are one JSON column, so the array is read, the entry replaced
 * and the column written back. A chat the user does not participate in is left
 * untouched and still answers 204, like the Go `UpdateOne` that matched nothing.
 */
export async function markChatViewed(env: Env, chatId: string, userId: string, at: number = nowMillis()): Promise<void> {
  const chat = await chatById(env, chatId);
  if (chat === null) {
    return;
  }
  let changed = false;
  const participants = chat.participants.map((participant) => {
    if (participant.userId !== userId) {
      return participant;
    }
    changed = true;
    return { ...participant, lastViewedAt: new Date(at).toISOString() };
  });
  if (!changed) {
    return;
  }
  await exec(env, "UPDATE chats SET participants = ? WHERE id = ?", [JSON.stringify(participants), chatId]);
}
