/**
 * Mongo documents -> D1 rows.
 *
 * The destination database is decided here, not by the old Mongo layout:
 *
 *   users, identities, refresh_tokens, badges, device_tokens, images,
 *   followings, blocked_users, reactions, comments, votes
 *       -> the database of the user the row belongs to (owner/actor)
 *   questions -> the creator's database
 *   chats     -> the first participant's database (the creator, pkg/service/chat.go)
 *   messages  -> the chat owner's database (messages.chat_id has a FK to chats)
 *   feed      -> the first entity's (author's) database
 *   categories -> every tenant database (the Worker folds the copies by id)
 *   admin_users, admin_sessions, tenants -> the control database
 *
 * `users` additionally creates the tenant registry entry; identities are not
 * assumed (a user may have none), so the registry row comes from the user.
 *
 * A document whose owner or parent is missing from the source is skipped and
 * counted as a warning, never imported into a guessed database.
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
import { CONTROL_TABLE_RANK, TENANT_TABLE_RANK } from "./collections.mjs";
import { insertStatement } from "./sql.mjs";

const UNUSABLE_PASSWORD_HASH_PREFIX = "bcrypt-migrated";

/** A password hash the Worker cannot verify, without keeping the bcrypt secret. */
export function unusablePasswordHash(originalHash) {
  return `${UNUSABLE_PASSWORD_HASH_PREFIX}$${sha256Hex(originalHash ?? "")}`;
}

export function tenantDatabaseName(env, tenantKey) {
  return `elek-${env}-u-${String(tenantKey).toLowerCase()}`;
}

function emptyCounts() {
  return { imported: 0, skipped: 0 };
}

/** Build the mutable plan the emitters and the report share. */
export function createPlan({ env, startedAt = Date.now(), schemaVersion = 0 }) {
  return {
    env,
    startedAt,
    schemaVersion,
    tenants: new Map(),
    control: { statements: [], counts: new Map() },
    collectionCounts: new Map(),
    warnings: [],
    passwordResets: new Set(),
  };
}

function tenantPlan(plan, tenantKey) {
  let tenant = plan.tenants.get(tenantKey);
  if (tenant === undefined) {
    tenant = {
      tenantKey,
      databaseName: tenantDatabaseName(plan.env, tenantKey),
      registry: false,
      createdAt: null,
      statements: [],
      votes: [],
      votesNeedDefer: false,
      emittedQuestions: new Set(),
      emittedChats: new Set(),
      deviceTokens: new Set(),
      counts: new Map(),
    };
    plan.tenants.set(tenantKey, tenant);
  }
  return tenant;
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

function tenantRow(plan, tenantKey, table, row, collection) {
  const tenant = tenantPlan(plan, tenantKey);
  const statement = { table, sql: insertStatement(table, row), collection };
  if (table === "votes") {
    tenant.votes.push(statement);
  } else {
    tenant.statements.push(statement);
  }
  bump(tenant.counts, table);
  if (table === "questions") {
    tenant.emittedQuestions.add(String(row.id));
  }
  if (table === "chats") {
    tenant.emittedChats.add(String(row.id));
  }
  return tenant;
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

  const questionOwners = new Map();
  for (const document of docsOf("questions")) {
    const id = documentId(document);
    const owner = text(document.createdBy ?? document.created_by);
    if (id.length > 0 && owner.length > 0) {
      questionOwners.set(id, owner);
    }
  }

  const chatOwners = new Map();
  for (const document of docsOf("chats")) {
    const id = documentId(document);
    const participants = storedParticipants(document);
    if (id.length === 0 || participants.length === 0) {
      continue;
    }
    // The creator is participants[0] (pkg/service/chat.go). A deleted creator
    // falls back to the next participant that still exists, so the chat and its
    // messages stay together in one database.
    const owner = hasUsers
      ? participants.find((participant) => userIds.has(participant.userId))?.userId
      : participants[0].userId;
    if (owner !== undefined && owner.length > 0) {
      chatOwners.set(id, owner);
    }
  }

  const adminUserIds = new Set(
    docsOf("admin_users")
      .map((document) => adminUserId(document))
      .filter((id) => id.length > 0),
  );

  return { hasUsers, hasQuestions, hasChats, hasAdminUsers, userIds, questionOwners, chatOwners, adminUserIds };
}

function adminUserId(document) {
  const id = documentId(document);
  if (id.length > 0) {
    return id;
  }
  const email = text(document.email).trim().toLowerCase();
  return email.length > 0 ? sha256Hex(email).slice(0, 24) : "";
}

/* ------------------------------------------------------------------ */
/* Mappers                                                             */
/* ------------------------------------------------------------------ */

function mapUsers(plan, documents, context) {
  for (const document of documents) {
    const id = documentId(document);
    if (id.length === 0) {
      skipped(plan, "users", "", "document has no _id");
      continue;
    }
    const tenant = tenantPlan(plan, id);
    tenant.registry = true;
    const createdAt = millis(document.createdAt, 0);
    tenant.createdAt = tenant.createdAt === null ? createdAt : Math.min(tenant.createdAt, createdAt);

    tenantRow(
      plan,
      id,
      "users",
      {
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
      },
      "users",
    );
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
    tenantRow(
      plan,
      owner,
      "identities",
      {
        id: documentId(document),
        provider,
        identity,
        user_id: owner,
        password: text(document.password),
        data: jsonObjectText(document.data),
        created_at: createdAt,
        updated_at: millis(document.updatedAt, createdAt),
      },
      "identities",
    );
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
    tenantRow(
      plan,
      owner,
      "refresh_tokens",
      {
        id,
        user_id: owner,
        user_agent: text(document.userAgent),
        created_at: millis(document.createdAt, 0),
      },
      "refresh_tokens",
    );
    imported(plan, "refresh_tokens");
  }
}

/** One `choices` row per embedded choice, in the order of the array. */
function mapChoices(plan, owner, questionId, value) {
  const choices = Array.isArray(value) ? value : [];
  choices.forEach((choice, position) => {
    const id = documentId(choice);
    if (id.length === 0) {
      plan.warnings.push({ collection: "questions", id: questionId, reason: `choice ${position} has no _id; not imported` });
      return;
    }
    tenantRow(
      plan,
      owner,
      "choices",
      {
        id,
        question_id: questionId,
        text: text(choice?.text),
        votes: intValue(choice?.votes),
        label: nullableText(choice?.label),
        position,
      },
      "questions",
    );
  });
}

function targetLabelText(document) {
  const raw = document.targetLabel ?? document.target_label ?? document.moderationLabels;
  if (Array.isArray(raw)) {
    return JSON.stringify(raw.map((item) => String(item)));
  }
  if (typeof raw === "string" && raw.length > 0) {
    return raw;
  }
  if (raw !== null && raw !== undefined) {
    return JSON.stringify(raw);
  }
  return null;
}

function mapQuestions(plan, documents, context) {
  for (const document of documents) {
    const owner = ownerOrSkip(plan, "questions", document, text(document.createdBy), context, "createdBy");
    if (owner === null) {
      continue;
    }
    const questionId = documentId(document);
    const createdAt = millis(document.createdAt, 0);
    const approvedAt = millis(document.approvedAt ?? document.transferModeratedAt, null);
    tenantRow(
      plan,
      owner,
      "questions",
      {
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
        approved_by: nullableText(document.approvedBy ?? document.transferModeratedBy),
        sentence: nullableText(document.sentence),
        target_label: targetLabelText(document),
      },
      "questions",
    );
    mapChoices(plan, owner, questionId, document.choices);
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
    if (context.indexes.hasQuestions && !context.indexes.questionOwners.has(question)) {
      skipped(plan, "votes", documentId(document), `question ${question} is not in the source`);
      continue;
    }
    const tenant = tenantRow(
      plan,
      owner,
      "votes",
      {
        id: documentId(document),
        user_id: owner,
        question_id: question,
        choice_id: nullableText(document.choice ?? document.choiceId),
        created_at: millis(document.createdAt, 0),
      },
      "votes",
    );
    if (!tenant.emittedQuestions.has(question)) {
      // The question lives in another tenant database. The schema declares
      // votes.question_id -> questions(id) regardless, so the import defers that
      // one check; see the README ("foreign keys").
      tenant.votesNeedDefer = true;
    }
    imported(plan, "votes");
  }
}

function mapCategories(plan, documents) {
  // categories.label is unique per database (ux_categories_label); the Mongo
  // collection had no such index. Keep the first category of a label rather than
  // letting INSERT OR REPLACE delete the earlier one.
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
    const row = {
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
    };
    const tenantKeys = [...plan.tenants.keys()];
    if (tenantKeys.length === 0) {
      skipped(plan, "categories", id, "no tenant database is known (no users in the source and no --tenant-ids)");
      continue;
    }
    for (const tenantKey of tenantKeys) {
      tenantRow(plan, tenantKey, "categories", { ...row }, "categories");
    }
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
    tenantRow(
      plan,
      owner,
      "reactions",
      {
        id: documentId(document),
        user_id: owner,
        type,
        parent_id: parent,
        reaction: text(document.reaction),
        created_at: millis(document.createdAt, 0),
      },
      "reactions",
    );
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
    tenantRow(
      plan,
      owner,
      "comments",
      {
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
      },
      "comments",
    );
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

function chatOwner(document, participants, context) {
  if (context.indexes.hasUsers) {
    const known = participants.find((participant) => context.indexes.userIds.has(participant.userId));
    if (known !== undefined) {
      return known.userId;
    }
    return "";
  }
  return participants[0]?.userId ?? "";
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
    const owner = chatOwner(document, participants, context);
    if (owner.length === 0) {
      skipped(plan, "chats", id, "no participant is a user in the source");
      continue;
    }
    const createdAt = millis(document.createdAt, 0);
    tenantRow(
      plan,
      owner,
      "chats",
      {
        id,
        participants: JSON.stringify(participants),
        created_at: createdAt,
        updated_at: millis(document.updatedAt, createdAt),
        last_message_id: nullableText(document.lastMessageId),
        last_message_content: nullableText(document.lastMessageContent),
      },
      "chats",
    );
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
    const owner = context.indexes.chatOwners.get(chatId);
    if (owner === undefined) {
      skipped(
        plan,
        "messages",
        documentId(document),
        context.indexes.hasChats
          ? `chat ${chatId} is not in the source`
          : "the chats collection is not in the source, so the chat owner is unknown",
      );
      continue;
    }
    tenantRow(
      plan,
      owner,
      "messages",
      {
        id: documentId(document),
        chat_id: chatId,
        sender_id: text(document.senderId),
        content: text(document.content),
        created_at: millis(document.createdAt, 0),
        reply_to: nullableText(document.replyTo),
      },
      "messages",
    );
    imported(plan, "messages");
  }
}

function parentExists(context, type, parent) {
  if (type === "question" && context.indexes.hasQuestions) {
    return context.indexes.questionOwners.has(parent);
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
    tenantRow(
      plan,
      owner,
      "followings",
      {
        id: documentId(document),
        user_id: owner,
        type,
        parent_id: parent,
        created_at: millis(document.createdAt, 0),
      },
      "followings",
    );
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
    tenantRow(
      plan,
      owner,
      "blocked_users",
      {
        id: documentId(document),
        user_id: owner,
        blocked_user_id: blocked,
        created_at: millis(document.createdAt, 0),
      },
      "blocked_users",
    );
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
    tenantRow(
      plan,
      owner,
      "badges",
      {
        id: documentId(document),
        user_id: owner,
        badge,
        meta: jsonObjectText(document.meta, "{}"),
        created_at: millis(document.createdAt, 0),
        expires_at: millis(document.expiresAt, null),
      },
      "badges",
    );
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
    const tenant = tenantPlan(plan, owner);
    const dedupeKey = token;
    if (tenant.deviceTokens.has(dedupeKey)) {
      skipped(plan, "device_tokens", documentId(document), `token is already present in tenant ${owner}`);
      continue;
    }
    tenant.deviceTokens.add(dedupeKey);
    const createdAt = millis(document.createdAt, 0);
    tenantRow(
      plan,
      owner,
      "device_tokens",
      {
        id: documentId(document),
        user_id: owner,
        device: text(document.device),
        token,
        platform: text(document.platform),
        created_at: createdAt,
        updated_at: millis(document.updatedAt, createdAt),
      },
      "device_tokens",
    );
    imported(plan, "device_tokens");
  }
}

function feedOwner(document, context) {
  const entities = stringArray(document.entities);
  const users = stringArray(document.users);
  if (context.indexes.hasUsers) {
    const entity = entities.find((id) => context.indexes.userIds.has(id));
    if (entity !== undefined) {
      return entity;
    }
    const user = users.find((id) => context.indexes.userIds.has(id));
    return user ?? "";
  }
  return entities[0] ?? users[0] ?? "";
}

function mapFeed(plan, documents, context) {
  for (const document of documents) {
    const id = documentId(document);
    if (id.length === 0) {
      skipped(plan, "feed", "", "document has no _id");
      continue;
    }
    const owner = feedOwner(document, context);
    if (owner.length === 0) {
      skipped(plan, "feed", id, "no entity/user of the item is a user in the source");
      continue;
    }
    tenantRow(
      plan,
      owner,
      "feed_items",
      {
        id,
        type: text(document.type),
        entities: jsonArrayText(document.entities),
        users: jsonArrayText(document.users),
        question: nullableText(document.question),
        choice: nullableText(document.choice),
        comment: nullableText(document.comment),
        meta: jsonObjectText(document.meta, "{}"),
        created_at: millis(document.createdAt, 0),
      },
      "feed",
    );
    imported(plan, "feed");
  }
}

function mapImages(plan, documents, context) {
  for (const document of documents) {
    const owner = ownerOrSkip(plan, "images", document, text(document.createdBy), context, "createdBy");
    if (owner === null) {
      continue;
    }
    tenantRow(
      plan,
      owner,
      "images",
      {
        id: documentId(document),
        created_by: owner,
        is_uploaded: flag(document.isUploaded),
        created_at: millis(document.createdAt, 0),
        uploaded_at: millis(document.uploadedAt, null),
        path: text(document.path),
        thumbnail_path: text(document.thumbnailPath),
        is_safe: flag(document.isSafe),
      },
      "images",
    );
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
      tenant_key: text(document.tenantKey),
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
 * @param {string} options.env dev|prod
 * @param {string[]} options.collections collections to import (all when empty)
 * @param {string[]} options.extraTenantKeys registry/tenant-ids keys, used for the category fan-out
 * @param {number} options.schemaVersion value written to control `tenants.schema_version`
 */
export function buildPlan({ source, env, collections, extraTenantKeys = [], schemaVersion = 0, startedAt = Date.now() }) {
  const plan = createPlan({ env, startedAt, schemaVersion });
  const selected = new Set(collections.length > 0 ? collections : MAPPERS.keys());
  const context = { indexes: buildIndexes(source) };

  // Known tenants: the users of the source plus whatever the registry or
  // --tenant-ids already knows. Categories fan out to all of them.
  for (const tenantKey of context.indexes.userIds) {
    tenantPlan(plan, tenantKey);
  }
  for (const tenantKey of extraTenantKeys) {
    tenantPlan(plan, tenantKey);
  }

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
  const byRank = (left, right) => tableRank(left.table) - tableRank(right.table);
  for (const tenant of plan.tenants.values()) {
    tenant.statements.sort(byRank);
    const registryCreatedAt = tenant.createdAt === null ? plan.startedAt : tenant.createdAt;
    tenant.registryCreatedAt = registryCreatedAt;
  }
  plan.control.statements.sort((left, right) => controlRank(left.table) - controlRank(right.table));
}

function tableRank(table) {
  return TENANT_TABLE_RANK.get(table) ?? 99;
}

function controlRank(table) {
  return CONTROL_TABLE_RANK.get(table) ?? 99;
}

/** The tenant registry rows, one per imported user. */
export function registryRows(plan) {
  const rows = [];
  for (const tenant of plan.tenants.values()) {
    if (!tenant.registry) {
      continue;
    }
    rows.push({
      tenant_key: tenant.tenantKey,
      d1_database_name: tenant.databaseName,
      schema_version: plan.schemaVersion,
      created_at: tenant.registryCreatedAt,
    });
  }
  return rows;
}
