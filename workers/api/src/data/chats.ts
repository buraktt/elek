/**
 * Chats, ported from pkg/data/chat.go and pkg/service/chat.go.
 *
 * A chat — and with it its messages — lives in the database of the user who
 * created it (the "owner"). The other participant reads a chat that belongs to
 * somebody else, so *every* chat lookup is a fan-out:
 *
 * - `chatById` asks each tenant database for the id (`fanoutFirst`, one query per
 *   tenant);
 * - `chatsForUser` reads the chats table of every tenant and keeps the ones the
 *   caller is a participant of, because SQLite cannot search the JSON
 *   `participants` column for an id without `json_each` and the D1 HTTP API stays
 *   with plain SQL.
 *
 * The cost is one query per tenant database per request, which is the price of a
 * database per user; nothing is cached (the Go API cached no chats either).
 *
 * Two fields the Go code joined at read time are stored here, because the tenant
 * schema has the columns: `last_message_content` is written together with
 * `last_message_id` (the Go aggregation `$lookup`ed the message) and the
 * participants keep only `userId` + `lastViewedAt` (the name, age and image come
 * from the users' own databases, see routes/chats.ts).
 */
import { ksuid, nowMillis, type Env } from "../core.ts";
import { exec, fanout, fanoutFirst, queryAll, queryOne, type Row } from "../d1.ts";
import { chatFromRow, type Chat } from "../rows.ts";

/** The columns of a chat row. */
export const CHAT_COLUMNS = "id, participants, created_at, updated_at, last_message_id, last_message_content";

/** The page size of pkg/data/chat.go `GetChats` (20 conversations). */
export const CHAT_PAGE_SIZE = 20;

/**
 * What is stored in the `participants` JSON column: the ids and when each
 * participant last opened the chat (pkg/model/chat.go `Participant` without the
 * joined display data).
 */
interface StoredParticipant {
  userId: string;
  lastViewedAt?: string;
}

/** A chat row together with the database that owns it. */
export interface OwnedChat {
  databaseId: string;
  chat: Chat;
}

/** The chat row of one database, by id, with no participant check. */
export async function chatIn(env: Env, databaseId: string, chatId: string): Promise<Chat | null> {
  if (chatId.length === 0) {
    return null;
  }
  const row = await queryOne<Row>(env, databaseId, `SELECT ${CHAT_COLUMNS} FROM chats WHERE id = ? LIMIT 1`, [
    chatId,
  ]);
  return row === null ? null : chatFromRow(row);
}

/** True when the user is one of the chat's participants. */
export function isParticipant(chat: Chat, userId: string): boolean {
  return chat.participants.some((participant) => participant.userId === userId);
}

/**
 * Locate a chat by id, wherever its owner's database is.
 *
 * Cost: `fanoutFirst` runs one `SELECT … FROM chats WHERE id = ?` per tenant
 * database. Called by every chat route, including the message routes, because the
 * chat of a `POST /chat/{id}/messages/create` belongs to the conversation, not to
 * the sender.
 */
export async function chatById(env: Env, chatId: string): Promise<OwnedChat | null> {
  if (chatId.length === 0) {
    return null;
  }
  return fanoutFirst<OwnedChat>(env, async (databaseId) => {
    const chat = await chatIn(env, databaseId, chatId);
    return chat === null ? null : { databaseId, chat };
  });
}

/**
 * pkg/data/chat.go `GetChat`: the chat by id *if the user participates*.
 * Go answered `mongo.ErrNoDocuments` for a chat of somebody else, which the
 * handler turned into 404 — the same answer as a chat that does not exist.
 *
 * Cost: one fan-out (`chatById`).
 */
export async function chatForUser(env: Env, chatId: string, userId: string): Promise<OwnedChat | null> {
  const owned = await chatById(env, chatId);
  if (owned === null || !isParticipant(owned.chat, userId)) {
    return null;
  }
  return owned;
}

/**
 * pkg/data/chat.go `GetChats`: the conversations of a user, most recently updated
 * first, `before` being a chat id (`_id < before`, as in Go).
 *
 * Cost: one `SELECT … FROM chats` per tenant database; the rows are filtered by
 * participant, sorted and paged in the Worker. The chat table of a tenant holds
 * only the conversations that user started, so the scan is small, but it is a
 * scan of every tenant.
 */
export async function chatsForUser(
  env: Env,
  userId: string,
  before: string | null,
  limit = CHAT_PAGE_SIZE,
): Promise<OwnedChat[]> {
  const pageSize = Math.max(1, Math.trunc(limit));
  const rows = await fanout<OwnedChat>(env, async (databaseId) => {
    const chats = await queryAll<Row>(env, databaseId, `SELECT ${CHAT_COLUMNS} FROM chats`);
    return chats
      .map(chatFromRow)
      .filter((chat) => isParticipant(chat, userId))
      .map((chat) => ({ databaseId, chat }));
  });

  const cursor = before !== null && before.length > 0 ? before : null;
  const selected = rows.filter((owned) => cursor === null || owned.chat.id < cursor);
  selected.sort((left, right) => {
    const leftAt = left.chat.updatedAt === undefined ? 0 : Date.parse(left.chat.updatedAt);
    const rightAt = right.chat.updatedAt === undefined ? 0 : Date.parse(right.chat.updatedAt);
    if (leftAt !== rightAt) {
      return rightAt - leftAt;
    }
    return left.chat.id < right.chat.id ? 1 : left.chat.id > right.chat.id ? -1 : 0;
  });
  return selected.slice(0, pageSize);
}

/**
 * pkg/data/chat.go `GetByParticipants`: the direct chat of two users.
 *
 * Cost: one fan-out; per tenant the caller's candidate chats are filtered in the
 * Worker (the participants are a JSON column, see the module comment).
 */
export async function chatBetween(env: Env, userIds: string[]): Promise<OwnedChat | null> {
  const wanted = userIds.filter((id) => id.length > 0);
  if (wanted.length === 0) {
    return null;
  }
  return fanoutFirst<OwnedChat>(env, async (databaseId) => {
    const rows = await queryAll<Row>(env, databaseId, `SELECT ${CHAT_COLUMNS} FROM chats`);
    for (const row of rows) {
      const chat = chatFromRow(row);
      if (wanted.every((id) => isParticipant(chat, id))) {
        return { databaseId, chat };
      }
    }
    return null;
  });
}

/** Insert a new chat (model.Chat `BeforeCreate`) into its owner's database. */
export async function createChat(
  env: Env,
  databaseId: string,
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
    databaseId,
    "INSERT INTO chats (id, participants, created_at, updated_at, last_message_id, last_message_content) " +
      "VALUES (?, ?, ?, ?, ?, ?)",
    [chat.id, JSON.stringify(participants), at, at, null, null],
  );
  return chat;
}

/**
 * pkg/data/chat.go `CreateMessage`'s second half: point the chat at its newest
 * message and stamp `updatedAt`.
 *
 * The Go aggregation joined the message text at read time; here the text is
 * denormalized into `last_message_content` (the tenant schema has the column), so
 * one write keeps `GET /chats` free of a second query.
 */
export async function touchChat(
  env: Env,
  databaseId: string,
  chatId: string,
  message: { id: string; content: string; createdAt: number },
): Promise<void> {
  await exec(
    env,
    databaseId,
    "UPDATE chats SET last_message_id = ?, last_message_content = ?, updated_at = ? WHERE id = ?",
    [message.id, message.content, message.createdAt, chatId],
  );
}

/**
 * pkg/data/chat.go `UpdateLastViewedAt`: stamp the caller's participant entry.
 *
 * The participants are one JSON column, so the array is read, the entry replaced
 * and the column written back. A chat the user does not participate in is left
 * untouched and still answers 204, like the Go `UpdateOne` that matched nothing.
 */
export async function markChatViewed(
  env: Env,
  databaseId: string,
  chatId: string,
  userId: string,
  at: number = nowMillis(),
): Promise<void> {
  const chat = await chatIn(env, databaseId, chatId);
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
  await exec(env, databaseId, "UPDATE chats SET participants = ? WHERE id = ?", [
    JSON.stringify(participants),
    chatId,
  ]);
}
