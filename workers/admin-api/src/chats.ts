/**
 * /api/chats and /api/chat/<chatId>.
 *
 * Ported from admin/src/server/chats.ts. `participants` is JSON text in the
 * chats table; participant names and profile images come from the `users`
 * table, exactly like the `$lookup` in the old aggregation.
 */
import type { Env } from "./env.ts";
import type { Param, Row } from "./d1.ts";
import { queryAll, queryOne } from "./d1.ts";
import type { Router } from "./router.ts";
import { filtersFrom, intValue, jsonResponse, nonEmptyString, notFound, readJsonBody } from "./http.ts";
import { withPermission } from "./require-auth.ts";
import { clampPage, clampPageSize, DEFAULT_PAGE_SIZE, pageOf, pageOffset } from "./pagination.ts";
import { isoTimestamp, likePattern, readIsoOrNow, readJsonArray, readNullableText, readText } from "./rows.ts";

const CHAT_COLUMNS = "id, participants, created_at, updated_at, last_message_id";
const MESSAGE_COLUMNS = "id, chat_id, sender_id, content, created_at, reply_to";

export interface ChatParticipant {
  userId: string;
  userName?: string;
  profileImage?: string;
  lastViewedAt?: string;
}

export interface ChatListItem {
  _id: string;
  participants: ChatParticipant[];
  createdAt: string;
  updatedAt: string;
  lastMessageId?: string;
}

export interface ChatMessage {
  _id: string;
  chatId: string;
  senderId: string;
  senderName: string;
  senderProfileImage?: string;
  content: string;
  createdAt: string;
  replyTo?: string;
}

interface StoredParticipant {
  userId?: unknown;
  lastViewedAt?: unknown;
}

type UserDirectory = Map<string, { name: string; profileImage: string }>;

/** Participant JSON: `[{ "userId": "...", "lastViewedAt": <ms|ISO> }]`. */
export function parseParticipants(value: unknown): ChatParticipant[] {
  const source = Array.isArray(value) ? value : [];
  const participants: ChatParticipant[] = [];
  for (const entry of source) {
    if (entry === null || typeof entry !== "object") {
      continue;
    }
    const record = entry as StoredParticipant;
    const userId =
      typeof record.userId === "string"
        ? record.userId
        : typeof record.userId === "number"
          ? String(record.userId)
          : "";
    if (userId.length === 0) {
      continue;
    }
    const participant: ChatParticipant = { userId };
    const lastViewedAt =
      typeof record.lastViewedAt === "number"
        ? isoTimestamp(record.lastViewedAt)
        : typeof record.lastViewedAt === "string"
          ? record.lastViewedAt
          : undefined;
    if (lastViewedAt !== undefined) {
      participant.lastViewedAt = lastViewedAt;
    }
    participants.push(participant);
  }
  return participants;
}

function readParticipants(row: Row): ChatParticipant[] {
  return parseParticipants(readJsonArray<unknown>(row, "participants"));
}

async function userDirectory(env: Env): Promise<UserDirectory> {
  const users = await queryAll<Row>(env, "SELECT id, name, profile_image FROM users");
  return new Map(
    users.map((user) => [
      readText(user, "id"),
      { name: readText(user, "name"), profileImage: readText(user, "profile_image") },
    ]),
  );
}

function mapChat(row: Row, users: UserDirectory): ChatListItem {
  const participants = readParticipants(row).map((participant) => {
    const user = users.get(participant.userId);
    const enriched: ChatParticipant = {
      userId: participant.userId,
      userName: user?.name !== undefined && user.name.length > 0 ? user.name : "Unknown User",
    };
    if (user !== undefined && user.profileImage.length > 0) {
      enriched.profileImage = user.profileImage;
    }
    if (participant.lastViewedAt !== undefined) {
      enriched.lastViewedAt = participant.lastViewedAt;
    }
    return enriched;
  });

  const lastMessageId = readNullableText(row, "last_message_id");
  return {
    _id: readText(row, "id"),
    participants,
    createdAt: readIsoOrNow(row, "created_at"),
    updatedAt: readIsoOrNow(row, "updated_at"),
    ...(lastMessageId === null ? {} : { lastMessageId }),
  };
}

function mapMessage(row: Row, users: UserDirectory): ChatMessage {
  const senderId = readText(row, "sender_id");
  const sender = users.get(senderId);
  const replyTo = readNullableText(row, "reply_to");
  const message: ChatMessage = {
    _id: readText(row, "id"),
    chatId: readText(row, "chat_id"),
    senderId,
    senderName: sender?.name !== undefined && sender.name.length > 0 ? sender.name : "Unknown User",
    content: readText(row, "content"),
    createdAt: readIsoOrNow(row, "created_at"),
  };
  if (sender !== undefined && sender.profileImage.length > 0) {
    message.senderProfileImage = sender.profileImage;
  }
  if (replyTo !== null) {
    message.replyTo = replyTo;
  }
  return message;
}

/** Messages for one chat: newest-first window, then oldest-first for display. */
async function loadMessages(
  env: Env,
  chatId: string,
  limit: number | undefined,
  offset: number | undefined,
): Promise<ChatMessage[]> {
  const [rows, users] = await Promise.all([
    queryAll<Row>(env, `SELECT ${MESSAGE_COLUMNS} FROM messages WHERE chat_id = ? ORDER BY created_at DESC`, [
      chatId,
    ]),
    userDirectory(env),
  ]);

  const start = offset !== undefined && offset > 0 ? offset : 0;
  const window = limit !== undefined && limit > 0 ? rows.slice(start, start + limit) : rows.slice(start);
  return window.reverse().map((row) => mapMessage(row, users));
}

export function register(router: Router): void {
  router.post(
    "/api/chats",
    withPermission("chats.read", async (ctx) => {
      const body = await readJsonBody(ctx.request);
      const page = clampPage(intValue(body.page, 1));
      const pageSize = clampPageSize(intValue(body.pageSize, DEFAULT_PAGE_SIZE));
      const filters = filtersFrom(body);
      const search = nonEmptyString(filters.search);
      const messageSearch = nonEmptyString(filters.messageSearch);
      const participantsFilter = Array.isArray(filters.participants)
        ? filters.participants.filter((participant): participant is string => typeof participant === "string")
        : [];

      const conditions: string[] = [];
      const params: Param[] = [];
      if (search !== undefined) {
        conditions.push("id LIKE ? ESCAPE '\\'");
        params.push(likePattern(search));
      }
      if (messageSearch !== undefined) {
        conditions.push(
          "id IN (SELECT chat_id FROM messages WHERE content LIKE ? ESCAPE '\\')",
        );
        params.push(likePattern(messageSearch));
      }
      for (const participant of participantsFilter) {
        conditions.push(
          "EXISTS (SELECT 1 FROM json_each(chats.participants) WHERE CAST(json_extract(json_each.value, '$.userId') AS TEXT) = ?)",
        );
        params.push(participant);
      }
      const where = conditions.length > 0 ? ` WHERE ${conditions.join(" AND ")}` : "";

      const counted = await queryOne<{ total: number }>(ctx.env, `SELECT COUNT(*) AS total FROM chats${where}`, params);
      const rows = await queryAll<Row>(
        ctx.env,
        `SELECT ${CHAT_COLUMNS} FROM chats${where} ORDER BY updated_at DESC, id DESC LIMIT ? OFFSET ?`,
        [...params, pageSize, pageOffset(page, pageSize)],
      );

      const users = await userDirectory(ctx.env);
      const result = pageOf(
        rows.map((row) => mapChat(row, users)),
        counted?.total ?? 0,
        page,
        pageSize,
      );
      return jsonResponse({
        chats: result.items,
        total: result.total,
        page: result.page,
        pageSize: result.pageSize,
        totalPages: result.totalPages,
      });
    }),
  );

  router.get(
    "/api/chat/:chatId",
    withPermission("chats.read", async (ctx) => {
      const chatId = ctx.params.chatId ?? "";
      const row = await queryOne<Row>(ctx.env, `SELECT ${CHAT_COLUMNS} FROM chats WHERE id = ?`, [chatId]);
      if (row === null) {
        return notFound("Chat not found");
      }

      const limitParam = ctx.url.searchParams.get("limit");
      const offsetParam = ctx.url.searchParams.get("offset");
      const limit = limitParam === null ? undefined : Math.max(0, intValue(limitParam, 0));
      const offset = offsetParam === null ? undefined : Math.max(0, intValue(offsetParam, 0));

      const [users, messages] = await Promise.all([
        userDirectory(ctx.env),
        loadMessages(ctx.env, chatId, limit, offset),
      ]);

      const chat = mapChat(row, users);
      return jsonResponse({ ...chat, messages });
    }),
  );
}
