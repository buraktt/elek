/**
 * Mongo documents -> D1 rows.
 *
 * Every product row goes to the shared data database (`elek-<env>-data`); the
 * owner is kept in the row's `user_id` / `created_by` / `created_by` column.
 * Back-office rows (`admin_users`, `admin_sessions`) go to the control database.
 *
 * A document whose owner or parent is missing from the source is skipped and
 * counted as a warning.
 */
import {
  documentId,
  flag,
  intValue,
  jsonArrayText,
  jsonObjectText,
  millis,
  nullableText,
  sha256Hex,
  stringArray,
  text,
} from "./normalize.mjs";
import { CONTROL_TABLE_RANK, DATA_TABLE_RANK } from "./collections.mjs";
import { insertStatement } from "./sql.mjs";

const UNUSABLE_PASSWORD_HASH_PREFIX = "bcrypt-migrated";

/** A password hash the Worker cannot verify, without keeping the bcrypt secret. */
export function unusablePasswordHash(originalHash) {
  return `${UNUSABLE_PASSWORD_HASH_PREFIX}$${sha256Hex(originalHash ?? "")}`;
}

function emptyCounts() {
  return { imported: 0, skipped: 0 };
}

/** Build the mutable plan the emitters and the report share. */
export function createPlan({ env, startedAt = Date.now() }) {
  return {
    env,
    startedAt,
    data: {
      statements: [],
      votes: [],
      votesNeedDefer: false,
      emittedQuestions: new Set(),
      deviceTokens: new Set(),
      counts: new Map(),
    },
    control: { statements: [], counts: new Map() },
    collectionCounts: new Map(),
    warnings: [],
    passwordResets: new Set(),
  };
}

function bump(map, table, amount = 1) {
  map.set(table, (map.get(table) ?? 0) + amount);
}

function collectionCount(plan, collection) {
  let counts = plan.collectionCounts.get(collection);
  if (counts === undefined) {
    counts = emptyCounts();
    plan.collectionCounts.set(collection, counts);
  }
  return counts;
}

function imported(plan, collection) {
  collectionCount(plan, collection).imported += 1;
}

function skipped(plan, collection, id, reason) {
  collectionCount(plan, collection).skipped += 1;
  plan.warnings.push({ collection, id: id ?? "", reason });
}

function controlRow(plan, table, row) {
  plan.control.statements.push({ table, sql: insertStatement(table, row) });
  bump(plan.control.counts, table);
}

function dataRow(plan, table, row) {
  const statement = { table, sql: insertStatement(table, row) };
  if (table === "votes") {
    plan.data.votes.push(statement);
  } else {
    plan.data.statements.push(statement);
  }
  bump(plan.data.counts, table);
  if (table === "questions") {
    plan.data.emittedQuestions.add(String(row.id));
  }
}

/* ------------------------------------------------------------------ */
/* Indexes used for ownership and reference checks                      */
/* ------------------------------------------------------------------ */

function buildIndexes(source) {
  const docsOf = (name) => source.docs.get(name) ?? [];
  const hasUsers = source.present.has("users");
  const hasQuestions = source.present.has("questions");
  const hasChats = source.present.has("chats");
  const hasAdminUsers = source.present.has("admin_users");

  const userIds = new Set(
    docsOf("users")
      .map((document) => documentId(document))
      .filter((id) => id.length > 0),
  );

  const questionIds = new Set(
    docsOf("questions")
      .filter((document) => documentId(document).length > 0 && text(document.createdBy ?? document.created_by).length > 0)
      .map((document) => documentId(document)),
  );

  const chatIds = new Set();
  for (const document of docsOf("chats")) {
    const id = documentId(document);
    const participants = storedParticipants(document);
    if (id.length > 0 && participants.length > 0 && hasKnownParticipant(participants, hasUsers, userIds)) {
      chatIds.add(id);
    }
  }

  const adminUserIds = new Set(
    docsOf("admin_users")
      .map((document) => adminUserId(document))
      .filter((id) => id.length > 0),
  );

  return { hasUsers, hasQuestions, hasChats, hasAdminUsers, userIds, questionIds, chatIds, adminUserIds };
}

function adminUserId(document) {
  const id = documentId(document);
  if (id.length > 0) {
    return id;
  }
  const email = text(document.email).trim().toLowerCase();
  return email.length > 0 ? sha256Hex(email).slice(0, 24) : "";
}

/** A chat is importable when one of its participants is a user of the source. */
function hasKnownParticipant(participants, hasUsers, userIds) {
  return hasUsers ? participants.some((participant) => userIds.has(participant.userId)) : participants.length > 0;
}

/* ------------------------------------------------------------------ */
/* Mappers                                                             */
/* ------------------------------------------------------------------ */

function mapUsers(plan, documents) {
  for (const document of documents) {
    const id = documentId(document);
    if (id.length === 0) {
      skipped(plan, "users", "", "document has no _id");
      continue;
    }
    const createdAt = millis(document.createdAt, 0);
    dataRow(plan, "users", {
      id,
      is_active: flag(document.isActive),
      state: nullableText(document.state),
      name: text(document.name),
      birthdate: millis(document.birthdate, null),
      categories: jsonArrayText(document.categories),
      labels: jsonArrayText(document.labels),
      likes: intValue(document.likes),
      dislikes: intValue(document.dislikes),
      comments: intValue(document.comments),
      chats: jsonArrayText(document.chats),
      created_at: createdAt,
      updated_at: millis(document.updatedAt, createdAt),
      profile_image: text(document.profileImage),
      is_profile_image_safe: flag(document.isProfileImageSafe),
      chat_threshold: intValue(document.chatThreshold),
      notify_on_publish: flag(document.notifyOnPublish),
      notify_on_follow: flag(document.notifyOnFollow),
      notify_on_reply: flag(document.notifyOnReply),
    });
    imported(plan, "users");
  }
}

function ownerOrSkip(plan, collection, document, owner, context, label) {
  if (owner.length === 0) {
    skipped(plan, collection, documentId(document), `${label} is empty`);
    return null;
  }
  if (context.indexes.hasUsers && !context.indexes.userIds.has(owner)) {
    skipped(plan, collection, documentId(document), `${label} ${owner} is not a user in the source`);
    return null;
  }
  return owner;
}

function mapIdentities(plan, documents, context) {
  for (const document of documents) {
    const owner = ownerOrSkip(plan, "identities", document, text(document.user ?? document.userId), context, "user");
    if (owner === null) {
      continue;
    }
    const provider = text(document.provider);
    const identity = text(document.identity);
    if (provider.length === 0 || identity.length === 0) {
      skipped(plan, "identities", documentId(document), "provider or identity is empty");
      continue;
    }
    const createdAt = millis(document.createdAt, 0);
    dataRow(plan, "identities", {
      id: documentId(document),
      provider,
      identity,
      user_id: owner,
      password: text(document.password),
      data: jsonObjectText(document.data),
      created_at: createdAt,
      updated_at: millis(document.updatedAt, createdAt),
    });
    imported(plan, "identities");
  }
}

function mapRefreshTokens(plan, documents, context) {
  for (const document of documents) {
    const owner = ownerOrSkip(plan, "refresh_tokens", document, text(document.user ?? document.userId), context, "user");
    if (owner === null) {
      continue;
    }
    const oldId = documentId(document);
    if (oldId.length === 0) {
      skipped(plan, "refresh_tokens", "", "document has no _id (the token)");
      continue;
    }
    // The Worker stores sha256(token) as the primary key and looks the row up by
    // hashing the presented token; the Go API stored the raw token as `_id`. The
    // hash keeps existing sessions working after the migration.
    const id = /^[0-9a-f]{64}$/i.test(oldId) ? sha256Hex(oldId.toLowerCase()) : oldId;
    dataRow(plan, "refresh_tokens", {
      id,
      user_id: owner,
      user_agent: text(document.userAgent),
      created_at: millis(document.createdAt, 0),
    });
    imported(plan, "refresh_tokens");
  }
}

/** One `choices` row per embedded choice, in the order of the array. */
function mapChoices(plan, questionId, value) {
  const choices = Array.isArray(value) ? value : [];
  choices.forEach((choice, position) => {
    const id = documentId(choice);
    if (id.length === 0) {
      plan.warnings.push({ collection: "questions", id: questionId, reason: `choice ${position} has no _id; not imported` });
      return;
    }
    dataRow(plan, "choices", {
      id,
      question_id: questionId,
      text: text(choice?.text),
      votes: intValue(choice?.votes),
      label: nullableText(choice?.label),
      position,
    });
  });
}

/**
 * `targetLabel` is a single label that restricts who receives the question. It
 * is unrelated to `moderationLabels`, which are the admin workflow tags
 * ("later", "delete", "redact", ...) stored in `question_moderation`.
 *
 * The earlier importer folded both fields into `target_label`; that made every
 * moderation-labelled question unreachable for the mobile clients. Keep them
 * apart here. An array in a legacy `targetLabel` is reduced to its first entry
 * because the product API compares one label.
 */
function targetLabelText(document) {
  const raw = document.targetLabel ?? document.target_label;
  if (Array.isArray(raw)) {
    return raw.length > 0 ? text(raw[0]) : null;
  }
  if (typeof raw === "string") {
    return raw.length > 0 ? raw : null;
  }
  if (typeof raw === "number" || typeof raw === "boolean") {
    return String(raw);
  }
  if (raw !== null && raw !== undefined) {
    return JSON.stringify(raw);
  }
  return null;
}

/**
 * The moderation row of a question, or null when the source document has no
 * moderation fields. `isTransferModerated` is the old admin flag; a saved
 * moderation always has `transferModeratedAt`/`By`.
 */
function moderationRow(questionId, document) {
  const labels = stringArray(document.moderationLabels);
  const moderatedAt = millis(document.transferModeratedAt, null);
  const moderatedBy = nullableText(document.transferModeratedBy);
  const explicit = document.isTransferModerated;
  if (explicit === undefined && moderatedAt === null && moderatedBy === null && labels.length === 0) {
    return null;
  }
  const transferModerated =
    explicit !== undefined ? explicit === true : moderatedAt !== null || moderatedBy !== null || labels.length > 0;
  return {
    question_id: questionId,
    transfer_moderated: flag(transferModerated),
    transfer_moderated_at: moderatedAt,
    transfer_moderated_by: moderatedBy,
    moderation_labels: jsonArrayText(labels),
  };
}

function mapQuestions(plan, documents, context) {
  for (const document of documents) {
    // questions.created_by has no foreign key: seeded questions are authored by
    // a system account that is not in `users`, and they must still import.
    const owner = text(document.createdBy);
    if (owner.length === 0) {
      skipped(plan, "questions", documentId(document), "createdBy is empty");
      continue;
    }
    const questionId = documentId(document);
    const createdAt = millis(document.createdAt, 0);
    const approvedAt = millis(document.approvedAt, null);
    dataRow(plan, "questions", {
      id: questionId,
      is_active: flag(document.isActive),
      text: text(document.text),
      category: text(document.category),
      votes: intValue(document.votes),
      skips: intValue(document.skips),
      likes: intValue(document.likes),
      dislikes: intValue(document.dislikes),
      comments: intValue(document.comments),
      created_at: createdAt,
      created_by: owner,
      updated_at: millis(document.updatedAt, createdAt),
      updated_by: nullableText(document.updatedBy),
      approved_at: approvedAt,
      approved_by: nullableText(document.approvedBy),
      sentence: nullableText(document.sentence),
      target_label: targetLabelText(document),
    });
    mapChoices(plan, questionId, document.choices);
    const moderation = moderationRow(questionId, document);
    if (moderation !== null) {
      dataRow(plan, "question_moderation", moderation);
    }
    imported(plan, "questions");
  }
}

function mapVotes(plan, documents, context) {
  for (const document of documents) {
    const owner = ownerOrSkip(plan, "votes", document, text(document.user ?? document.userId), context, "user");
    if (owner === null) {
      continue;
    }
    const question = text(document.question ?? document.questionId);
    if (question.length === 0) {
      skipped(plan, "votes", documentId(document), "question is empty");
      continue;
    }
    if (context.indexes.hasQuestions && !context.indexes.questionIds.has(question)) {
      skipped(plan, "votes", documentId(document), `question ${question} is not in the source`);
      continue;
    }
    dataRow(plan, "votes", {
      id: documentId(document),
      user_id: owner,
      question_id: question,
      choice_id: nullableText(document.choice ?? document.choiceId),
      created_at: millis(document.createdAt, 0),
    });
    if (!plan.data.emittedQuestions.has(question)) {
      // The question is not part of this import (--only, or not yet in the data
      // database). The schema declares votes.question_id -> questions(id)
      // regardless, so the import defers that one check; see the README.
      plan.data.votesNeedDefer = true;
    }
    imported(plan, "votes");
  }
}

function mapCategories(plan, documents) {
  // categories.label is unique (ux_categories_label); the Mongo collection had no
  // such index. Keep the first category of a label rather than letting
  // INSERT OR REPLACE delete the earlier one.
  const seenLabels = new Set();
  for (const document of documents) {
    const id = documentId(document);
    if (id.length === 0) {
      skipped(plan, "categories", "", "document has no _id");
      continue;
    }
    const label = text(document.label);
    if (seenLabels.has(label)) {
      skipped(plan, "categories", id, `label ${JSON.stringify(label)} already exists (unique in D1)`);
      continue;
    }
    seenLabels.add(label);
    dataRow(plan, "categories", {
      id,
      label,
      questions: intValue(document.questions),
      votes: intValue(document.votes),
      skips: intValue(document.skips),
      created_by: text(document.createdBy),
      updated_by: nullableText(document.updatedBy),
      created_at: millis(document.createdAt, 0),
      updated_at: millis(document.updatedAt, millis(document.createdAt, 0)),
      is_active: flag(document.isActive),
    });
    imported(plan, "categories");
  }
}

function mapReactions(plan, documents, context) {
  for (const document of documents) {
    const owner = ownerOrSkip(plan, "reactions", document, text(document.user ?? document.userId), context, "user");
    if (owner === null) {
      continue;
    }
    const type = text(document.type);
    const parent = text(document.parent ?? document.parentId);
    if (type.length === 0 || parent.length === 0) {
      skipped(plan, "reactions", documentId(document), "type or parent is empty");
      continue;
    }
    dataRow(plan, "reactions", {
      id: documentId(document),
      user_id: owner,
      type,
      parent_id: parent,
      reaction: text(document.reaction),
      created_at: millis(document.createdAt, 0),
    });
    imported(plan, "reactions");
  }
}

function mapComments(plan, documents, context) {
  for (const document of documents) {
    const owner = ownerOrSkip(plan, "comments", document, text(document.createdBy), context, "createdBy");
    if (owner === null) {
      continue;
    }
    const type = text(document.type);
    if (type.length === 0) {
      skipped(plan, "comments", documentId(document), "type is empty");
      continue;
    }
    dataRow(plan, "comments", {
      id: documentId(document),
      type,
      parent_id: text(document.parent ?? document.parentId),
      text: text(document.text),
      choice_id: nullableText(document.choice ?? document.choiceId),
      created_by: owner,
      name: text(document.name),
      profile_image: nullableText(document.profileImage),
      likes: intValue(document.likes),
      dislikes: intValue(document.dislikes),
      comments: intValue(document.comments),
      created_at: millis(document.createdAt, 0),
    });
    imported(plan, "comments");
  }
}

function storedParticipants(document) {
  const raw = Array.isArray(document.participants) ? document.participants : [];
  const participants = [];
  for (const participant of raw) {
    const userId = text(participant?.userId);
    if (userId.length === 0) {
      continue;
    }
    const lastViewedAt = millis(participant.lastViewedAt, null);
    participants.push(
      lastViewedAt === null
        ? { userId }
        : { userId, lastViewedAt: new Date(lastViewedAt).toISOString() },
    );
  }
  return participants;
}

function mapChats(plan, documents, context) {
  for (const document of documents) {
    const id = documentId(document);
    if (id.length === 0) {
      skipped(plan, "chats", "", "document has no _id");
      continue;
    }
    const participants = storedParticipants(document);
    if (participants.length === 0) {
      skipped(plan, "chats", id, "no participant with a userId");
      continue;
    }
    if (!hasKnownParticipant(participants, context.indexes.hasUsers, context.indexes.userIds)) {
      skipped(plan, "chats", id, "no participant is a user in the source");
      continue;
    }
    const createdAt = millis(document.createdAt, 0);
    dataRow(plan, "chats", {
      id,
      participants: JSON.stringify(participants),
      created_at: createdAt,
      updated_at: millis(document.updatedAt, createdAt),
      last_message_id: nullableText(document.lastMessageId),
      last_message_content: nullableText(document.lastMessageContent),
    });
    imported(plan, "chats");
  }
}

function mapMessages(plan, documents, context) {
  for (const document of documents) {
    const chatId = text(document.chatId);
    if (chatId.length === 0) {
      skipped(plan, "messages", documentId(document), "chatId is empty");
      continue;
    }
    if (!context.indexes.chatIds.has(chatId)) {
      skipped(
        plan,
        "messages",
        documentId(document),
        context.indexes.hasChats
          ? `chat ${chatId} is not in the source`
          : "the chats collection is not in the source, so the chat is unknown",
      );
      continue;
    }
    dataRow(plan, "messages", {
      id: documentId(document),
      chat_id: chatId,
      sender_id: text(document.senderId),
      content: text(document.content),
      created_at: millis(document.createdAt, 0),
      reply_to: nullableText(document.replyTo),
    });
    imported(plan, "messages");
  }
}

function parentExists(context, type, parent) {
  if (type === "question" && context.indexes.hasQuestions) {
    return context.indexes.questionIds.has(parent);
  }
  if (type === "user" && context.indexes.hasUsers) {
    return context.indexes.userIds.has(parent);
  }
  return true;
}

function mapFollowings(plan, documents, context) {
  for (const document of documents) {
    const owner = ownerOrSkip(plan, "followings", document, text(document.user ?? document.userId), context, "user");
    if (owner === null) {
      continue;
    }
    const type = text(document.type);
    const parent = text(document.parent ?? document.parentId);
    if (type.length === 0 || parent.length === 0) {
      skipped(plan, "followings", documentId(document), "type or parent is empty");
      continue;
    }
    if (!parentExists(context, type, parent)) {
      skipped(plan, "followings", documentId(document), `${type} ${parent} is not in the source`);
      continue;
    }
    dataRow(plan, "followings", {
      id: documentId(document),
      user_id: owner,
      type,
      parent_id: parent,
      created_at: millis(document.createdAt, 0),
    });
    imported(plan, "followings");
  }
}

function mapBlockedUsers(plan, documents, context) {
  for (const document of documents) {
    const owner = ownerOrSkip(plan, "blocked_users", document, text(document.userId ?? document.user), context, "userId");
    if (owner === null) {
      continue;
    }
    const blocked = text(document.blockedUserId);
    if (blocked.length === 0) {
      skipped(plan, "blocked_users", documentId(document), "blockedUserId is empty");
      continue;
    }
    if (context.indexes.hasUsers && !context.indexes.userIds.has(blocked)) {
      skipped(plan, "blocked_users", documentId(document), `blocked user ${blocked} is not in the source`);
      continue;
    }
    dataRow(plan, "blocked_users", {
      id: documentId(document),
      user_id: owner,
      blocked_user_id: blocked,
      created_at: millis(document.createdAt, 0),
    });
    imported(plan, "blocked_users");
  }
}

function mapBadges(plan, documents, context) {
  for (const document of documents) {
    const owner = ownerOrSkip(plan, "badges", document, text(document.user ?? document.userId), context, "user");
    if (owner === null) {
      continue;
    }
    const badge = text(document.badge);
    if (badge.length === 0) {
      skipped(plan, "badges", documentId(document), "badge is empty");
      continue;
    }
    dataRow(plan, "badges", {
      id: documentId(document),
      user_id: owner,
      badge,
      meta: jsonObjectText(document.meta, "{}"),
      created_at: millis(document.createdAt, 0),
      expires_at: millis(document.expiresAt, null),
    });
    imported(plan, "badges");
  }
}

function mapDeviceTokens(plan, documents, context) {
  for (const document of documents) {
    const owner = ownerOrSkip(plan, "device_tokens", document, text(document.user ?? document.userId), context, "user");
    if (owner === null) {
      continue;
    }
    const token = text(document.token);
    if (token.length === 0) {
      skipped(plan, "device_tokens", documentId(document), "token is empty");
      continue;
    }
    // device_tokens.token is unique across the data database.
    if (plan.data.deviceTokens.has(token)) {
      skipped(plan, "device_tokens", documentId(document), "token is already imported");
      continue;
    }
    plan.data.deviceTokens.add(token);
    const createdAt = millis(document.createdAt, 0);
    dataRow(plan, "device_tokens", {
      id: documentId(document),
      user_id: owner,
      device: text(document.device),
      token,
      platform: text(document.platform),
      created_at: createdAt,
      updated_at: millis(document.updatedAt, createdAt),
    });
    imported(plan, "device_tokens");
  }
}

/** A feed item is kept when one of its entities or users is known. */
function feedHasKnownOwner(document, context) {
  const entities = stringArray(document.entities);
  const users = stringArray(document.users);
  if (context.indexes.hasUsers) {
    return entities.some((id) => context.indexes.userIds.has(id)) || users.some((id) => context.indexes.userIds.has(id));
  }
  return entities.length > 0 || users.length > 0;
}

function mapFeed(plan, documents, context) {
  for (const document of documents) {
    const id = documentId(document);
    if (id.length === 0) {
      skipped(plan, "feed", "", "document has no _id");
      continue;
    }
    if (!feedHasKnownOwner(document, context)) {
      skipped(plan, "feed", id, "no entity/user of the item is a user in the source");
      continue;
    }
    dataRow(plan, "feed_items", {
      id,
      type: text(document.type),
      entities: jsonArrayText(document.entities),
      users: jsonArrayText(document.users),
      question: nullableText(document.question),
      choice: nullableText(document.choice),
      comment: nullableText(document.comment),
      meta: jsonObjectText(document.meta, "{}"),
      created_at: millis(document.createdAt, 0),
    });
    imported(plan, "feed");
  }
}

function mapImages(plan, documents, context) {
  for (const document of documents) {
    const owner = ownerOrSkip(plan, "images", document, text(document.createdBy), context, "createdBy");
    if (owner === null) {
      continue;
    }
    dataRow(plan, "images", {
      id: documentId(document),
      created_by: owner,
      is_uploaded: flag(document.isUploaded),
      created_at: millis(document.createdAt, 0),
      uploaded_at: millis(document.uploadedAt, null),
      path: text(document.path),
      thumbnail_path: text(document.thumbnailPath),
      is_safe: flag(document.isSafe),
    });
    imported(plan, "images");
  }
}

function rolesText(document) {
  const roles = document.roles;
  if (Array.isArray(roles)) {
    return JSON.stringify(roles.map((role) => String(role)));
  }
  if (typeof roles === "string" && roles.trim().length > 0) {
    try {
      const parsed = JSON.parse(roles);
      if (Array.isArray(parsed)) {
        return JSON.stringify(parsed.map((role) => String(role)));
      }
    } catch {
      // a comma separated list, as the seed script accepts
      return JSON.stringify(
        roles
          .split(",")
          .map((role) => role.trim())
          .filter((role) => role.length > 0),
      );
    }
  }
  // A row in the admin_users collection is a back-office account; the old admin
  // required the "admin" role, and the control schema defaults to it.
  return JSON.stringify(["admin"]);
}

function mapAdminUsers(plan, documents) {
  for (const document of documents) {
    const email = text(document.email).trim().toLowerCase();
    if (email.length === 0) {
      skipped(plan, "admin_users", documentId(document), "email is empty");
      continue;
    }
    const id = adminUserId(document);
    const createdAt = millis(document.createdAt, 0);
    const oldHash = text(
      document.passwordHash ?? document.password_hash ?? document.password ?? document.hashedPassword,
    );
    controlRow(plan, "admin_users", {
      id,
      email,
      name: text(document.name),
      password_hash: unusablePasswordHash(oldHash),
      roles: rolesText(document),
      is_active: document.isActive === undefined && document.is_active === undefined ? 1 : flag(document.isActive ?? document.is_active),
      created_at: createdAt,
      updated_at: millis(document.updatedAt, createdAt),
    });
    plan.passwordResets.add(email);
    imported(plan, "admin_users");
  }
}

function mapAdminSessions(plan, documents, context) {
  for (const document of documents) {
    const id = documentId(document);
    if (id.length === 0) {
      skipped(plan, "admin_sessions", "", "document has no _id");
      continue;
    }
    const adminUser = text(document.adminUserId ?? document.userId ?? document.user);
    if (adminUser.length === 0) {
      skipped(plan, "admin_sessions", id, "adminUserId/userId is empty");
      continue;
    }
    if (context.indexes.hasAdminUsers && !context.indexes.adminUserIds.has(adminUser)) {
      skipped(plan, "admin_sessions", id, `admin user ${adminUser} is not in the source`);
      continue;
    }
    const createdAt = millis(document.createdAt, 0);
    controlRow(plan, "admin_sessions", {
      id,
      admin_user_id: adminUser,
      created_at: createdAt,
      expires_at: millis(document.expiresAt, createdAt + 24 * 60 * 60 * 1000),
    });
    imported(plan, "admin_sessions");
  }
}

const MAPPERS = new Map([
  ["users", mapUsers],
  ["identities", mapIdentities],
  ["refresh_tokens", mapRefreshTokens],
  ["questions", mapQuestions],
  ["votes", mapVotes],
  ["categories", mapCategories],
  ["reactions", mapReactions],
  ["comments", mapComments],
  ["chats", mapChats],
  ["messages", mapMessages],
  ["followings", mapFollowings],
  ["blocked_users", mapBlockedUsers],
  ["badges", mapBadges],
  ["device_tokens", mapDeviceTokens],
  ["feed", mapFeed],
  ["images", mapImages],
  ["admin_users", mapAdminUsers],
  ["admin_sessions", mapAdminSessions],
]);

/**
 * Build a plan from the normalized source.
 *
 * @param {object} options
 * @param {ReturnType<import("./source.mjs").readDumpDirectory>} options.source
 * @param {string} options.env dev|staging|prod
 * @param {string[]} options.collections collections to import (all when empty)
 */
export function buildPlan({ source, env, collections, startedAt = Date.now() }) {
  const plan = createPlan({ env, startedAt });
  const selected = new Set(collections.length > 0 ? collections : MAPPERS.keys());
  const context = { indexes: buildIndexes(source) };

  for (const [collection, mapper] of MAPPERS) {
    if (!selected.has(collection)) {
      continue;
    }
    const documents = source.docs.get(collection);
    if (documents === undefined) {
      // Selected but absent from the source; the CLI reports this separately.
      continue;
    }
    const prepared =
      collection === "admin_users"
        ? documents
        : documents.filter((document) => {
            if (documentId(document).length > 0) {
              return true;
            }
            skipped(plan, collection, "", "document has no _id");
            return false;
          });
    mapper(plan, prepared, context);
  }

  finalizePlan(plan);
  return plan;
}

function finalizePlan(plan) {
  plan.data.statements.sort((left, right) => rank(DATA_TABLE_RANK, left.table) - rank(DATA_TABLE_RANK, right.table));
  plan.control.statements.sort((left, right) => rank(CONTROL_TABLE_RANK, left.table) - rank(CONTROL_TABLE_RANK, right.table));
}

function rank(ranks, table) {
  return ranks.get(table) ?? 99;
}
