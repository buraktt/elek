/**
 * /api/chats and /api/chat/<chatId>.
 *
 * Ported from admin/src/server/chats.ts. `participants` is JSON text in the
 * tenant schema; participant names and profile images come from the tenant's
 * `users` table, exactly like the `$lookup` in the old aggregation.
 */
import type { Env } from "./env.ts";
import type { QueryParam, Row } from "./d1.ts";
import { queryAll } from "./d1.ts";
import type { Router } from "./router.ts";
import { findAcrossTenants, fanOutWithTenant } from "./fanout.ts";
import { filtersFrom, intValue, jsonResponse, nonEmptyString, notFound, readJsonBody } from "./http.ts";
import { withAuth } from "./require-auth.ts";
import { clampPage, clampPageSize, DEFAULT_PAGE_SIZE, paginate, sortByIsoDesc } from "./pagination.ts";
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

function participantIds(row: Row): string[] {
  return readParticipants(row).map((participant) => participant.userId);
}

async function userDirectory(env: Env, databaseId: string): Promise<Map<string, { name: string; profileImage: string }>> {
  const users = await queryAll<Row>(env, databaseId, "SELECT id, name, profile_image FROM users");
  return new Map(
    users.map((user) => [readText(user, "id"), { name: readText(user, "name"), profileImage: readText(user, "profile_image") }]),
  );
}

function mapChat(row: Row, users: Map<string, { name: string; profileImage: string }>): ChatListItem {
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

function mapMessage(row: Row, users: Map<string, { name: string; profileImage: string }>): ChatMessage {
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
  databaseId: string,
  chatId: string,
  limit: number | undefined,
  offset: number | undefined,
): Promise<ChatMessage[]> {
  const [rows, users] = await Promise.all([
    queryAll<Row>(
      env,
      databaseId,
      `SELECT ${MESSAGE_COLUMNS} FROM messages WHERE chat_id = ? ORDER BY created_at DESC`,
      [chatId],
    ),
    userDirectory(env, databaseId),
  ]);

  const start = offset !== undefined && offset > 0 ? offset : 0;
  const window = limit !== undefined && limit > 0 ? rows.slice(start, start + limit) : rows.slice(start);
  return window.reverse().map((row) => mapMessage(row, users));
}

export function register(router: Router): void {
  router.post(
    "/api/chats",
    withAuth(async (ctx) => {
      const body = await readJsonBody(ctx.request);
      const page = clampPage(intValue(body.page, 1));
      const pageSize = clampPageSize(intValue(body.pageSize, DEFAULT_PAGE_SIZE));
      const filters = filtersFrom(body);
      const search = nonEmptyString(filters.search);
      const messageSearch = nonEmptyString(filters.messageSearch);
      const participantsFilter = Array.isArray(filters.participants)
        ? filters.participants.filter((participant): participant is string => typeof participant === "string")
        : [];

      const entries = await fanOutWithTenant(ctx.env, async (tenant) => {
        const conditions: string[] = [];
        const params: QueryParam[] = [];
        if (search !== undefined) {
          conditions.push("id LIKE ? ESCAPE '\\'");
          params.push(likePattern(search));
        }
        const where = conditions.length > 0 ? ` WHERE ${conditions.join(" AND ")}` : "";
        const chats = await queryAll<Row>(
          ctx.env,
          tenant.databaseId,
          `SELECT ${CHAT_COLUMNS} FROM chats${where}`,
          params,
        );

        let messageMatches: Set<string> | null = null;
        if (messageSearch !== undefined) {
          const messages = await queryAll<Row>(
            ctx.env,
            tenant.databaseId,
            "SELECT DISTINCT chat_id FROM messages WHERE content LIKE ? ESCAPE '\\'",
            [likePattern(messageSearch)],
          );
          messageMatches = new Set(messages.map((message) => readText(message, "chat_id")));
        }

        const users = await userDirectory(ctx.env, tenant.databaseId);
        return chats
          .filter((chat) => {
            if (messageMatches !== null && !messageMatches.has(readText(chat, "id"))) {
              return false;
            }
            if (participantsFilter.length > 0) {
              const ids = participantIds(chat);
              if (!participantsFilter.every((participant) => ids.includes(participant))) {
                return false;
              }
            }
            return true;
          })
          .map((chat) => mapChat(chat, users));
      });

      const chats = sortByIsoDesc(
        entries.map((entry) => entry.value),
        (chat) => chat.updatedAt,
      );
      const result = paginate(chats, page, pageSize);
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
    withAuth(async (ctx) => {
      const chatId = ctx.params.chatId ?? "";
      const owner = await findAcrossTenants(ctx.env, async (tenant) => {
        const row = await queryAll<Row>(ctx.env, tenant.databaseId, `SELECT ${CHAT_COLUMNS} FROM chats WHERE id = ?`, [
          chatId,
        ]);
        return row[0] ?? null;
      });
      if (owner === null) {
        return notFound("Chat not found");
      }

      const limitParam = ctx.url.searchParams.get("limit");
      const offsetParam = ctx.url.searchParams.get("offset");
      const limit = limitParam === null ? undefined : Math.max(0, intValue(limitParam, 0));
      const offset = offsetParam === null ? undefined : Math.max(0, intValue(offsetParam, 0));

      const [users, messages] = await Promise.all([
        userDirectory(ctx.env, owner.tenant.databaseId),
        loadMessages(ctx.env, owner.tenant.databaseId, chatId, limit, offset),
      ]);

      const chat = mapChat(owner.value, users);
      return jsonResponse({ ...chat, messages });
    }),
  );
}
