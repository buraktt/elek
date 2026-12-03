/**
 * Chat messages, ported from pkg/data/chat.go (`GetMessages`, `CreateMessage`).
 *
 * A message lives in the same database as its chat, i.e. the database of the user
 * who created the chat — not the sender's. The chat owner's database therefore
 * holds a conversation the other participant writes to; routes/chats.ts locates
 * the chat with `chatById` (a fan-out) and passes the owning database here.
 *
 * The Go `$lookup` on `replyTo` (+ `$unwind`, preserving an empty reply) is a
 * second read of the same table: `messagesById` reads the replied messages in one
 * query per id, at most one page (20) per request.
 */
import { ksuid, nowMillis, type Env } from "../core.ts";
import { exec, queryAll, queryOne, type Row } from "../d1.ts";
import { messageFromRow, type Message } from "../rows.ts";

/** The columns of a message row. */
export const MESSAGE_COLUMNS = "id, chat_id, sender_id, content, created_at, reply_to";

/** The page size of pkg/data/chat.go `GetMessages` (20 messages). */
export const MESSAGE_PAGE_SIZE = 20;

/**
 * One page of a chat's messages, newest first.
 *
 * `before` is a message id, compared against the ksuid like the Go `_id < before`
 * filter (which the Go code combined with a `createdAt` sort; the two orders
 * agree, ksuids are time ordered and the rows are inserted in that order).
 */
export async function messagesOf(
  env: Env,
  databaseId: string,
  chatId: string,
  before: string | null,
  limit = MESSAGE_PAGE_SIZE,
): Promise<Message[]> {
  const pageSize = Math.max(1, Math.trunc(limit));
  const params: Array<string | number> = [chatId];
  if (before !== null && before.length > 0) {
    params.push(before);
  }
  const rows = await queryAll<Row>(
    env,
    databaseId,
    `SELECT ${MESSAGE_COLUMNS} FROM messages WHERE chat_id = ?` +
      (before !== null && before.length > 0 ? " AND id < ?" : "") +
      ` ORDER BY created_at DESC, id DESC LIMIT ${pageSize}`,
    params,
  );
  return rows.map(messageFromRow);
}

/** One message row of the chat's database. */
export async function messageIn(env: Env, databaseId: string, id: string): Promise<Message | null> {
  if (id.length === 0) {
    return null;
  }
  const row = await queryOne<Row>(env, databaseId, `SELECT ${MESSAGE_COLUMNS} FROM messages WHERE id = ? LIMIT 1`, [
    id,
  ]);
  return row === null ? null : messageFromRow(row);
}

/**
 * Resolve the messages a page replies to (the Go aggregation's `replyToMessage`).
 *
 * Cost: one query per distinct reply id, at most one page of messages. A single
 * `IN (…)` statement would be one query, but the D1 statements this code base
 * sends stay inside the subset every caller understands (`data/questions.ts
 * readQuestions` is the one exception, and it is not reused here).
 */
export async function messagesById(
  env: Env,
  databaseId: string,
  ids: string[],
): Promise<Map<string, Message>> {
  const unique = [...new Set(ids.filter((id) => id.length > 0))];
  const messages = await Promise.all(unique.map(async (id) => [id, await messageIn(env, databaseId, id)] as const));
  const found = new Map<string, Message>();
  for (const [id, message] of messages) {
    if (message !== null) {
      found.set(id, message);
    }
  }
  return found;
}

/** Insert a message into the chat's database and answer it (model.Message `BeforeCreate`). */
export async function createMessage(
  env: Env,
  databaseId: string,
  input: { chatId: string; senderId: string; content: string; replyTo?: string; now?: number },
): Promise<Message> {
  const at = input.now ?? nowMillis();
  const replyTo = input.replyTo !== undefined && input.replyTo.length > 0 ? input.replyTo : undefined;
  const message: Message = {
    id: ksuid(),
    chatId: input.chatId,
    senderId: input.senderId,
    content: input.content,
    createdAt: new Date(at).toISOString(),
    ...(replyTo === undefined ? {} : { replyTo }),
  };
  await exec(
    env,
    databaseId,
    "INSERT INTO messages (id, chat_id, sender_id, content, created_at, reply_to) VALUES (?, ?, ?, ?, ?, ?)",
    [message.id, message.chatId, message.senderId, message.content, at, replyTo ?? null],
  );
  return message;
}
