/**
 * Chat routes, ported from cmd/api/handler/chat/*.go, pkg/service/chat.go and
 * pkg/data/chat.go.
 *
 * | method | path                          | answer                                     |
 * | ------ | ----------------------------- | ------------------------------------------ |
 * | POST   | /chat/create {with, message}  | 201 `{"id": "…"}`                          |
 * | GET    | /chats?before=                | []model.Chat, `null` when there is none     |
 * | GET    | /chat/{chatId}                | model.Chat, 404 when not a participant      |
 * | GET    | /chat/{id}/messages?before=   | []model.Message, `null` when there is none  |
 * | POST   | /chat/{id}/messages/create    | 201 model.Message                          |
 * | POST   | /chat/{id}/view               | 204, no body                               |
 *
 * Storage and the fan-out it costs: a chat (and its messages) lives in the
 * database of the user who created it. Both participants read the same row, so
 * every lookup by chat id is a `fanoutFirst` over the tenant databases, and
 * `GET /chats` scans the chats table of every tenant to find the conversations
 * the caller takes part in. The exact cost is documented in `data/chats.ts`; the
 * messages add no fan-out of their own because they live next to their chat.
 * Participant display data (name, age, image) is a cross-tenant read per
 * participant (`data/users-read.ts`), and the push notification of a new message
 * is one more read of the recipients' device tokens in their own databases.
 *
 * Deviations from the Go API, all documented where they happen:
 * - the Go service published a `sendChatNotification` task to SQS and the
 *   consumer did the FCM fan-out. The Worker has no queue: `notifyChatMessage`
 *   sends the same notification inline, best effort, and a failure is swallowed
 *   (the Go consumer retried the message instead);
 * - the Go pipeline joined the participants' users with `$lookup` + `$unwind`,
 *   an inner join: a participant whose user row is gone disappeared from the
 *   answer. This port drops that participant too, and answers 404 for a chat in
 *   which no participant resolves;
 * - the Go chat row stored only `lastMessageId` and joined the message text at
 *   read time; the tenant schema has `last_message_content`, so the text is
 *   written with the chat (`data/chats.ts touchChat`);
 * - rate limiting (Redis) and Sentry have no Worker equivalent and are not
 *   replaced.
 */
import { ApiError, type Env } from "../core.ts";
import { tenantDatabaseOf, tenantOf } from "../d1.ts";
import { json, type Ctx, type Router } from "../http.ts";
import { ageFromBirthdate, type Chat, type Message } from "../rows.ts";
import { publicObjectUrl, sendPush } from "../services.ts";
import { readUser, readUsers } from "../data/users-read.ts";
import { isBlocked } from "../data/blocked-users.ts";
import { pushTokensOf } from "../data/device-tokens.ts";
import {
  chatBetween,
  chatForUser,
  chatsForUser,
  createChat,
  markChatViewed,
  touchChat,
  type OwnedChat,
} from "../data/chats.ts";
import { createMessage, messagesById, messagesOf } from "../data/messages.ts";
import { visibleProfileImage, voteSimilarity } from "./users.ts";

/**
 * The Go chat handlers answered `{"code": "invalid_request", "message": "invalid
 * request body"}` — lowercase, unlike the rest of the API. `requestBody` produces
 * the uppercase code of the other handlers, so the chats parse their own.
 */
async function chatBody<T>(ctx: Ctx): Promise<T> {
  try {
    return await ctx.body<T>();
  } catch {
    throw new ApiError(400, "invalid request body", { code: "invalid_request" });
  }
}

/**
 * model.Chat with the participants' display data (pkg/data/chat.go GetChat /
 * GetChats).
 *
 * `participants` stores only the ids and `lastViewedAt`; `name`, `age` and
 * `profileImage` come from each participant's own database, with the
 * pkg/util/database.go image rule (own image always, somebody else's only when it
 * was flagged safe). Cost: one registry lookup + one query per participant, run
 * in parallel — for a page of 20 chats that is up to 40 reads.
 */
export interface ChatBody {
  id: string;
  participants: Array<Record<string, unknown>>;
  createdAt?: string;
  updatedAt?: string;
  lastMessageId?: string;
  lastMessageContent?: string;
}

export async function chatResponse(ctx: Ctx, chat: Chat): Promise<ChatBody> {
  const users = await readUsers(
    ctx.env,
    chat.participants.map((participant) => participant.userId),
  );
  const participants: Array<Record<string, unknown>> = [];
  for (const participant of chat.participants) {
    const user = users.get(participant.userId);
    if (user === undefined) {
      // The Go aggregation's inner join dropped the unresolvable participant.
      continue;
    }
    const image = visibleProfileImage(user, ctx.userId, ctx.env);
    const age = ageFromBirthdate(user.birthdate);
    participants.push({
      userId: participant.userId,
      name: user.name,
      ...(participant.lastViewedAt === undefined ? {} : { lastViewedAt: participant.lastViewedAt }),
      ...(image.length === 0 ? {} : { profileImage: image }),
      // model.Participant `age,omitempty`: an unknown birthdate is left out.
      ...(age > 0 ? { age } : {}),
    });
  }
  return {
    id: chat.id,
    participants,
    ...(chat.createdAt === undefined ? {} : { createdAt: chat.createdAt }),
    ...(chat.updatedAt === undefined ? {} : { updatedAt: chat.updatedAt }),
    ...(chat.lastMessageId === undefined ? {} : { lastMessageId: chat.lastMessageId }),
    ...(chat.lastMessageContent === undefined ? {} : { lastMessageContent: chat.lastMessageContent }),
  };
}

/** model.Message, with the replied message when this one is a reply. */
export function messageResponse(message: Message, replies: Map<string, Message>): Record<string, unknown> {
  const replyTo = message.replyTo;
  const replied = replyTo === undefined ? undefined : replies.get(replyTo);
  return {
    id: message.id,
    chatId: message.chatId,
    senderId: message.senderId,
    content: message.content,
    ...(message.createdAt === undefined ? {} : { createdAt: message.createdAt }),
    ...(replyTo === undefined ? {} : { replyTo }),
    ...(replied === undefined ? {} : { replyToMessage: messageResponse(replied, new Map()) }),
  };
}

/**
 * The `sendChatNotification` task of pkg/service/consumer.go, inline.
 *
 * The Go consumer loaded the chat, the sender, and for every other participant
 * their device tokens, then sent `{chatId, type: "chat_message", image}` to FCM
 * with the sender's name as the title and the message as the body. A Worker has
 * no queue, so this happens on the request path, only once the message is stored,
 * and never fails the request (try/catch): a push is a side effect, the message
 * is the answer.
 */
async function notifyChatMessage(env: Env, chat: Chat, senderId: string, content: string): Promise<void> {
  try {
    const sender = await readUser(env, senderId);
    const senderImage = sender?.profileImage ?? "";
    const image =
      sender !== null && sender.isProfileImageSafe && senderImage.length > 0 ? publicObjectUrl(env, senderImage) : "";
    const data: Record<string, string> = { chatId: chat.id, type: "chat_message", image };
    const recipients = chat.participants.filter((participant) => participant.userId !== senderId);
    await Promise.all(
      recipients.map(async (participant) => {
        const tokens = await pushTokensOf(env, participant.userId);
        await Promise.all(
          tokens.map(async (device) => {
            try {
              await sendPush(env, { token: device.token, title: sender?.name ?? "", body: content, data });
            } catch {
              // Best effort: FCM refusing one token must not fail the message.
            }
          }),
        );
      }),
    );
  } catch {
    // Best effort, see above.
  }
}

/** Store a message in its chat's database, stamp the chat and notify the others. */
async function postMessage(
  env: Env,
  owned: OwnedChat,
  senderId: string,
  content: string,
  replyTo?: string,
): Promise<Message> {
  const message = await createMessage(env, owned.databaseId, {
    chatId: owned.chat.id,
    senderId,
    content,
    ...(replyTo === undefined ? {} : { replyTo }),
  });
  await touchChat(env, owned.databaseId, owned.chat.id, {
    id: message.id,
    content: message.content,
    createdAt: message.createdAt === undefined ? Date.now() : Date.parse(message.createdAt),
  });
  await notifyChatMessage(env, owned.chat, senderId, content);
  return message;
}

/**
 * POST /chat/create {with, message}
 *
 * Go `ChatService.CreateChat`: 400 invalid_request for a missing `with`, a
 * missing `message` or a chat with oneself; 403 user_blocked when either side
 * blocked the other *or* when the two users' vote similarity is below the
 * recipient's `chatThreshold` (the Go service answered ErrBlocked for both); 500
 * internal_error for everything else, including an unknown recipient. An existing
 * direct chat is reused: the message is appended and its id answered.
 *
 * Cost: the block checks are one query in each user's database, the similarity is
 * the two vote reads of `/user/{id}/similarity`, the direct chat is a fan-out and
 * the new chat is written to the creator's database.
 */
async function createChatRoute(ctx: Ctx): Promise<Response> {
  const body = await chatBody<{ with?: unknown; message?: unknown }>(ctx);
  const withId = typeof body.with === "string" ? body.with : "";
  const content = typeof body.message === "string" ? body.message : "";

  if (withId.length === 0) {
    throw new ApiError(400, "with is required", { code: "invalid_request" });
  }
  if (content.length === 0) {
    throw new ApiError(400, "message is required", { code: "invalid_request" });
  }
  if (ctx.userId.length === 0) {
    throw new ApiError(401, "unauthorized", { code: "unauthorized" });
  }
  if (ctx.userId === withId) {
    throw new ApiError(400, "cannot create chat with self", { code: "invalid_request" });
  }

  const callerDatabaseId = await tenantDatabaseOf(ctx.env, ctx.userId);
  const target = await tenantOf(ctx.env, withId);
  const blockedByCaller = await isBlocked(ctx.env, callerDatabaseId, ctx.userId, withId);
  const blockedByTarget =
    target === null ? false : await isBlocked(ctx.env, target.databaseId, withId, ctx.userId);
  if (blockedByCaller || blockedByTarget) {
    throw new ApiError(403, "user is blocked", { code: "user_blocked" });
  }

  const existing = await chatBetween(ctx.env, [ctx.userId, withId]);
  if (existing !== null) {
    try {
      await postMessage(ctx.env, existing, ctx.userId, content);
    } catch {
      throw new ApiError(500, "could not create chat", { code: "internal_error" });
    }
    return json({ id: existing.chat.id }, 201);
  }

  // pkg/service/chat.go: the recipient's chatThreshold is a percentage (0-100)
  // and is compared against the vote similarity of the two users.
  const [similarity, recipient] = await Promise.all([
    voteSimilarity(ctx.env, ctx.userId, callerDatabaseId, withId),
    readUser(ctx.env, withId),
  ]);
  if (recipient === null) {
    // model.ErrUserNotFound, which the Go handler answered with its generic 500.
    throw new ApiError(500, "could not create chat", { code: "internal_error" });
  }
  if ((similarity ?? 0) < recipient.chatThreshold) {
    throw new ApiError(403, "user is blocked", { code: "user_blocked" });
  }

  try {
    const chat = await createChat(ctx.env, callerDatabaseId, { createdBy: ctx.userId, with: withId });
    await postMessage(ctx.env, { databaseId: callerDatabaseId, chat }, ctx.userId, content);
    return json({ id: chat.id }, 201);
  } catch {
    throw new ApiError(500, "could not create chat", { code: "internal_error" });
  }
}

/**
 * GET /chats?before=
 *
 * Go `ChatHandler.GetChats`: 401 unauthorized without a session, 500 internal_error
 * when the repository fails, otherwise the conversations of the caller ordered by
 * `updatedAt` descending, 20 per page, `before` being a chat id.
 */
async function getChats(ctx: Ctx): Promise<Response> {
  if (ctx.userId.length === 0) {
    throw new ApiError(401, "unauthorized", { code: "unauthorized" });
  }
  const before = ctx.query.get("before");
  let chats: OwnedChat[];
  try {
    chats = await chatsForUser(ctx.env, ctx.userId, before !== null && before.length > 0 ? before : null);
  } catch {
    throw new ApiError(500, "could not get chats", { code: "internal_error" });
  }

  const response: ChatBody[] = [];
  for (const owned of chats) {
    const chat = await chatResponse(ctx, owned.chat);
    // A chat in which no participant resolves is what the Go inner join dropped.
    if (chat.participants.length > 0) {
      response.push(chat);
    }
  }
  if (response.length === 0) {
    // Go marshalled the nil slice as `null`.
    return json(null);
  }
  return json(response);
}

/** GET /chat/{chatId}: 404 not_found unless the caller is a participant. */
async function getChat(ctx: Ctx): Promise<Response> {
  const chatId = ctx.params.chatId ?? "";
  if (ctx.userId.length === 0) {
    throw new ApiError(401, "unauthorized", { code: "unauthorized" });
  }
  const owned = await chatForUser(ctx.env, chatId, ctx.userId);
  if (owned === null) {
    throw new ApiError(404, "chat not found", { code: "not_found" });
  }
  const chat = await chatResponse(ctx, owned.chat);
  if (chat.participants.length === 0) {
    throw new ApiError(404, "chat not found", { code: "not_found" });
  }
  return json(chat);
}

/**
 * GET /chat/{id}/messages?before=
 *
 * Go `ChatHandler.GetMessages`: the participant check comes first (404 not_found
 * "chat not found"), then one page of 20 messages newest first, `before` being a
 * message id, each with the message it replies to.
 */
async function getMessages(ctx: Ctx): Promise<Response> {
  const chatId = ctx.params.id ?? "";
  if (ctx.userId.length === 0) {
    throw new ApiError(401, "unauthorized", { code: "unauthorized" });
  }
  const owned = await chatForUser(ctx.env, chatId, ctx.userId);
  if (owned === null) {
    throw new ApiError(404, "chat not found", { code: "not_found" });
  }

  const before = ctx.query.get("before");
  let messages: Message[];
  try {
    messages = await messagesOf(
      ctx.env,
      owned.databaseId,
      chatId,
      before !== null && before.length > 0 ? before : null,
    );
  } catch {
    throw new ApiError(500, "could not get messages", { code: "internal_error" });
  }
  if (messages.length === 0) {
    return json(null);
  }

  const replies = await messagesById(
    ctx.env,
    owned.databaseId,
    messages.map((message) => message.replyTo ?? ""),
  );
  return json(messages.map((message) => messageResponse(message, replies)));
}

/**
 * POST /chat/{id}/messages/create {content, replyTo}
 *
 * Go `ChatHandler.CreateMessage`: 400 invalid_request for a broken body, 404
 * not_found for a chat the caller does not participate in, 500 internal_error when
 * the write fails, 201 with the stored message. The chat's `updatedAt` and its
 * last message are refreshed in the same database, and the other participants get
 * the FCM notification the Go consumer sent.
 */
async function createMessageRoute(ctx: Ctx): Promise<Response> {
  const chatId = ctx.params.id ?? "";
  const body = await chatBody<{ content?: unknown; replyTo?: unknown }>(ctx);
  const content = typeof body.content === "string" ? body.content : "";
  const replyTo = typeof body.replyTo === "string" && body.replyTo.length > 0 ? body.replyTo : undefined;

  if (ctx.userId.length === 0) {
    throw new ApiError(401, "unauthorized", { code: "unauthorized" });
  }
  const owned = await chatForUser(ctx.env, chatId, ctx.userId);
  if (owned === null) {
    throw new ApiError(404, "chat not found", { code: "not_found" });
  }

  let message: Message;
  try {
    message = await postMessage(ctx.env, owned, ctx.userId, content, replyTo);
  } catch {
    throw new ApiError(500, "could not create message", { code: "internal_error" });
  }
  return json(messageResponse(message, new Map()), 201);
}

/**
 * POST /chat/{id}/view
 *
 * Go `ChatHandler.UpdateLastViewedAt`: stamp the caller's participant entry and
 * answer 204 without a body. A chat the caller does not participate in is not an
 * error — the Go `UpdateOne` matched nothing and still answered 204.
 */
async function updateLastViewedAt(ctx: Ctx): Promise<Response> {
  const chatId = ctx.params.id ?? "";
  if (ctx.userId.length === 0) {
    throw new ApiError(401, "unauthorized", { code: "unauthorized" });
  }
  const owned = await chatForUser(ctx.env, chatId, ctx.userId);
  if (owned !== null) {
    try {
      await markChatViewed(ctx.env, owned.databaseId, chatId, ctx.userId);
    } catch {
      throw new ApiError(500, "could not update last viewed", { code: "internal_error" });
    }
  }
  return new Response(null, { status: 204 });
}

export function registerChats(router: Router): void {
  router.post("/chat/create", createChatRoute);
  router.get("/chats", getChats);
  router.get("/chat/{chatId}", getChat);
  router.get("/chat/{id}/messages", getMessages);
  router.post("/chat/{id}/messages/create", createMessageRoute);
  router.post("/chat/{id}/view", updateLastViewedAt);
}
