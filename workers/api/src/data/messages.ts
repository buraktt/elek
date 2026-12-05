/**
 * Chat messages, ported from pkg/data/chat.go (`GetMessages`, `CreateMessage`).
 *
 * Messages live in the shared data database and reference their chat by id.
 */
import { ksuid, nowMillis, type Env } from "../core.ts";
import { exec, queryAll, type Param, type Row } from "../d1.ts";
import { messageFromRow, type Message } from "../rows.ts";

/** The columns of a message row. */
export const MESSAGE_COLUMNS = "id, chat_id, sender_id, content, created_at, reply_to";

/** The page size of pkg/data/chat.go `GetMessages` (20 messages). */
export const MESSAGE_PAGE_SIZE = 20;

/**
 * One page of a chat's messages, newest first.
 *
 * `before` is a message id, compared against the ksuid like the Go `_id < before`
 * filter (ksuids are time ordered, so the two orders agree).
 */
export async function messagesOf(
  env: Env,
  chatId: string,
  before: string | null,
  limit = MESSAGE_PAGE_SIZE,
): Promise<Message[]> {
  const pageSize = Math.max(1, Math.trunc(limit));
  const params: Param[] = [chatId];
  let sql = `SELECT ${MESSAGE_COLUMNS} FROM messages WHERE chat_id = ?`;
  if (before !== null && before.length > 0) {
    params.push(before);
    sql += " AND id < ?";
  }
  sql += ` ORDER BY created_at DESC, id DESC LIMIT ${pageSize}`;
  const rows = await queryAll<Row>(env, sql, params);
  return rows.map(messageFromRow);
}

/**
 * Resolve the messages a page replies to (the Go aggregation's `replyToMessage`),
 * in one query.
 */
export async function messagesById(env: Env, ids: string[]): Promise<Map<string, Message>> {
  const unique = [...new Set(ids.filter((id) => id.length > 0))];
  const found = new Map<string, Message>();
  if (unique.length === 0) {
    return found;
  }
  const placeholders = unique.map(() => "?").join(", ");
  const rows = await queryAll<Row>(env, `SELECT ${MESSAGE_COLUMNS} FROM messages WHERE id IN (${placeholders})`, unique);
  for (const row of rows) {
    const message = messageFromRow(row);
    found.set(message.id, message);
  }
  return found;
}

/** Insert a message and answer it (model.Message `BeforeCreate`). */
export async function createMessage(
  env: Env,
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
    "INSERT INTO messages (id, chat_id, sender_id, content, created_at, reply_to) VALUES (?, ?, ?, ?, ?, ?)",
    [message.id, message.chatId, message.senderId, message.content, at, replyTo ?? null],
  );
  return message;
}
