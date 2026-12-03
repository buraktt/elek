/**
 * Row mapping between D1 (snake_case columns, unix milliseconds, JSON text) and
 * the JSON shapes the mobile clients expect (camelCase, RFC 3339 timestamps,
 * real booleans).
 *
 * Every collection keeps the field names of the former Mongo documents, so the
 * clients do not change. The mapper of a collection lives next to its row
 * reader/writer here; queries stay in the collection module.
 */
import type { Row } from "./d1.ts";

export function str(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

export function optStr(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

export function num(value: unknown, fallback = 0): number {
  return typeof value === "number" ? value : Number(value ?? fallback) || fallback;
}

export function nullableNum(value: unknown): number | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function bool(value: unknown): boolean {
  return value === 1 || value === true || value === "1";
}

export function jsonArray(value: unknown): string[] {
  if (typeof value !== "string" || value.length === 0) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map((item) => String(item)) : [];
  } catch {
    return [];
  }
}

export function jsonObject(value: unknown): Record<string, unknown> {
  if (typeof value !== "string" || value.length === 0) {
    return {};
  }
  try {
    const parsed: unknown = JSON.parse(value);
    return parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

export function jsonValue(value: unknown): unknown {
  if (typeof value !== "string" || value.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return undefined;
  }
}

export function text(value: unknown[]): string {
  return JSON.stringify(value);
}

/** Unix milliseconds -> RFC 3339 (Mongo's time JSON). */
export function iso(value: unknown): string | null {
  const millis = nullableNum(value);
  return millis === null ? null : new Date(millis).toISOString();
}

export function isoOrUndefined(value: unknown): string | undefined {
  return iso(value) ?? undefined;
}

export function flag(value: boolean): number {
  return value ? 1 : 0;
}

// --- models ----------------------------------------------------------------
// The JSON shapes are the ones the Go API served (pkg/model/*.go json tags).

export interface User {
  id: string;
  isActive: boolean;
  state?: string;
  name: string;
  birthdate?: string;
  categories: string[];
  labels?: string[];
  likes: number;
  dislikes: number;
  comments: number;
  chats: string[];
  profileImage?: string;
  isProfileImageSafe: boolean;
  chatThreshold: number;
  notifyOnPublish: boolean;
  notifyOnFollow: boolean;
  notifyOnReply: boolean;
}

export const USER_STATE = {
  register: "register",
  categories: "categories",
  communicationPreferences: "communicationPreferences",
} as const;

export function userFromRow(row: Row): User {
  const user: User = {
    id: str(row.id),
    isActive: bool(row.is_active),
    name: str(row.name),
    categories: jsonArray(row.categories),
    likes: num(row.likes),
    dislikes: num(row.dislikes),
    comments: num(row.comments),
    chats: jsonArray(row.chats),
    isProfileImageSafe: bool(row.is_profile_image_safe),
    chatThreshold: num(row.chat_threshold),
    notifyOnPublish: bool(row.notify_on_publish),
    notifyOnFollow: bool(row.notify_on_follow),
    notifyOnReply: bool(row.notify_on_reply),
  };
  const state = optStr(row.state);
  if (state !== undefined) {
    user.state = state;
  }
  const birthdate = iso(row.birthdate);
  if (birthdate !== null) {
    user.birthdate = birthdate;
  }
  const profileImage = optStr(row.profile_image);
  if (profileImage !== undefined) {
    user.profileImage = profileImage;
  }
  const labels = jsonArray(row.labels);
  if (labels.length > 0) {
    user.labels = labels;
  }
  return user;
}

export interface Identity {
  id: string;
  provider: string;
  identity: string;
  user: string;
  password: string;
  data?: Record<string, unknown>;
}

export function identityFromRow(row: Row): Identity {
  const data = jsonObject(row.data);
  return {
    id: str(row.id),
    provider: str(row.provider),
    identity: str(row.identity),
    user: str(row.user_id),
    password: str(row.password),
    ...(Object.keys(data).length > 0 ? { data } : {}),
  };
}

export interface RefreshToken {
  id: string;
  user: string;
  userAgent: string;
  createdAt?: string;
}

export function refreshTokenFromRow(row: Row): RefreshToken {
  return {
    id: str(row.id),
    user: str(row.user_id),
    userAgent: str(row.user_agent),
    createdAt: isoOrUndefined(row.created_at),
  };
}

export interface Category {
  id: string;
  label: string;
  questions: number;
  votes: number;
  skips: number;
  createdBy: string;
  updatedBy?: string;
  createdAt?: string;
  updatedAt?: string;
  isActive: boolean;
}

export function categoryFromRow(row: Row): Category {
  return {
    id: str(row.id),
    label: str(row.label),
    questions: num(row.questions),
    votes: num(row.votes),
    skips: num(row.skips),
    createdBy: str(row.created_by),
    ...(optStr(row.updated_by) === undefined ? {} : { updatedBy: str(row.updated_by) }),
    ...(iso(row.created_at) === null ? {} : { createdAt: iso(row.created_at) as string }),
    ...(iso(row.updated_at) === null ? {} : { updatedAt: iso(row.updated_at) as string }),
    isActive: bool(row.is_active),
  };
}

export interface Choice {
  id: string;
  text: string;
  votes: number;
  label?: string;
}

export interface Question {
  id: string;
  isActive: boolean;
  text: string;
  choices: Choice[];
  category: string;
  votes: number;
  skips: number;
  likes: number;
  dislikes: number;
  comments: number;
  createdAt?: string;
  createdBy: string;
  updatedAt?: string;
  updatedBy?: string;
  approvedAt?: string;
  approvedBy?: string;
  sentence?: string;
  targetLabel?: string;
}

export function choicesFromRow(value: unknown): Choice[] {
  if (typeof value !== "string" || value.length === 0) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.map((item) => {
      const choice = (item ?? {}) as Record<string, unknown>;
      return {
        id: str(choice.id),
        text: str(choice.text),
        votes: num(choice.votes),
        ...(optStr(choice.label) === undefined ? {} : { label: str(choice.label) }),
      };
    });
  } catch {
    return [];
  }
}

export function choicesToText(choices: Choice[]): string {
  return JSON.stringify(choices);
}

export function questionFromRow(row: Row): Question {
  const question: Question = {
    id: str(row.id),
    isActive: bool(row.is_active),
    text: str(row.text),
    choices: choicesFromRow(row.choices),
    category: str(row.category),
    votes: num(row.votes),
    skips: num(row.skips),
    likes: num(row.likes),
    dislikes: num(row.dislikes),
    comments: num(row.comments),
    createdBy: str(row.created_by),
  };
  const createdAt = iso(row.created_at);
  if (createdAt !== null) question.createdAt = createdAt;
  const updatedAt = iso(row.updated_at);
  if (updatedAt !== null) question.updatedAt = updatedAt;
  const updatedBy = optStr(row.updated_by);
  if (updatedBy !== undefined) question.updatedBy = updatedBy;
  const approvedAt = iso(row.approved_at);
  if (approvedAt !== null) question.approvedAt = approvedAt;
  const approvedBy = optStr(row.approved_by);
  if (approvedBy !== undefined) question.approvedBy = approvedBy;
  const sentence = optStr(row.sentence);
  if (sentence !== undefined) question.sentence = sentence;
  return question;
}

export interface Vote {
  id: string;
  user: string;
  question: string;
  choice?: string;
  createdAt?: string;
}

export function voteFromRow(row: Row): Vote {
  return {
    id: str(row.id),
    user: str(row.user_id),
    question: str(row.question_id),
    ...(optStr(row.choice_id) === undefined ? {} : { choice: str(row.choice_id) }),
    createdAt: isoOrUndefined(row.created_at),
  };
}

export interface Reaction {
  id: string;
  user: string;
  type: string;
  parent: string;
  reaction: string;
  createdAt?: string;
}

export function reactionFromRow(row: Row): Reaction {
  return {
    id: str(row.id),
    user: str(row.user_id),
    type: str(row.type),
    parent: str(row.parent_id),
    reaction: str(row.reaction),
    createdAt: isoOrUndefined(row.created_at),
  };
}

export interface Comment {
  id: string;
  type: string;
  parent: string;
  text: string;
  choice?: string;
  createdBy: string;
  name?: string;
  profileImage?: string;
  likes: number;
  dislikes: number;
  comments: number;
  createdAt?: string;
}

export function commentFromRow(row: Row): Comment {
  return {
    id: str(row.id),
    type: str(row.type),
    parent: str(row.parent_id),
    text: str(row.text),
    ...(optStr(row.choice_id) === undefined ? {} : { choice: str(row.choice_id) }),
    createdBy: str(row.created_by),
    ...(optStr(row.name) === undefined ? {} : { name: str(row.name) }),
    ...(optStr(row.profile_image) === undefined ? {} : { profileImage: str(row.profile_image) }),
    likes: num(row.likes),
    dislikes: num(row.dislikes),
    comments: num(row.comments),
    createdAt: isoOrUndefined(row.created_at),
  };
}

export interface Participant {
  userId: string;
  name: string;
  lastViewedAt?: string;
  profileImage?: string;
  age?: number;
}

export interface Chat {
  id: string;
  participants: Participant[];
  createdAt?: string;
  updatedAt?: string;
  lastMessageId?: string;
  lastMessageContent?: string;
}

export function participantsFromRow(value: unknown): Participant[] {
  if (typeof value !== "string" || value.length === 0) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.map((item) => {
      const participant = (item ?? {}) as Record<string, unknown>;
      return {
        userId: str(participant.userId),
        name: str(participant.name),
        ...(optStr(participant.lastViewedAt) === undefined ? {} : { lastViewedAt: str(participant.lastViewedAt) }),
        ...(optStr(participant.profileImage) === undefined ? {} : { profileImage: str(participant.profileImage) }),
        ...(num(participant.age) > 0 ? { age: num(participant.age) } : {}),
      };
    });
  } catch {
    return [];
  }
}

export function chatFromRow(row: Row): Chat {
  return {
    id: str(row.id),
    participants: participantsFromRow(row.participants),
    createdAt: isoOrUndefined(row.created_at),
    updatedAt: isoOrUndefined(row.updated_at),
    ...(optStr(row.last_message_id) === undefined ? {} : { lastMessageId: str(row.last_message_id) }),
    ...(optStr(row.last_message_content) === undefined
      ? {}
      : { lastMessageContent: str(row.last_message_content) }),
  };
}

export interface Message {
  id: string;
  chatId: string;
  senderId: string;
  content: string;
  createdAt?: string;
  replyTo?: string;
  replyToMessage?: Message;
}

export function messageFromRow(row: Row): Message {
  return {
    id: str(row.id),
    chatId: str(row.chat_id),
    senderId: str(row.sender_id),
    content: str(row.content),
    createdAt: isoOrUndefined(row.created_at),
    ...(optStr(row.reply_to) === undefined ? {} : { replyTo: str(row.reply_to) }),
  };
}

export interface Following {
  id: string;
  user: string;
  type: string;
  parent: string;
  createdAt?: string;
}

export function followingFromRow(row: Row): Following {
  return {
    id: str(row.id),
    user: str(row.user_id),
    type: str(row.type),
    parent: str(row.parent_id),
    createdAt: isoOrUndefined(row.created_at),
  };
}

export interface BlockedUser {
  id: string;
  user: string;
  blockedUser: string;
  createdAt?: string;
}

export function blockedUserFromRow(row: Row): BlockedUser {
  return {
    id: str(row.id),
    user: str(row.user_id),
    blockedUser: str(row.blocked_user_id),
    createdAt: isoOrUndefined(row.created_at),
  };
}

export interface Badge {
  id: string;
  user: string;
  badge: string;
  createdAt?: string;
  meta?: unknown;
  expiresAt?: string;
}

export function badgeFromRow(row: Row): Badge {
  const meta = jsonValue(row.meta);
  return {
    id: str(row.id),
    user: str(row.user_id),
    badge: str(row.badge),
    createdAt: isoOrUndefined(row.created_at),
    ...(meta === undefined ? {} : { meta }),
    ...(iso(row.expires_at) === null ? {} : { expiresAt: iso(row.expires_at) as string }),
  };
}

export interface DeviceToken {
  id: string;
  user: string;
  device: string;
  token: string;
  platform?: string;
}

export function deviceTokenFromRow(row: Row): DeviceToken {
  return {
    id: str(row.id),
    user: str(row.user_id),
    device: str(row.device),
    token: str(row.token),
    ...(optStr(row.platform) === undefined ? {} : { platform: str(row.platform) }),
  };
}

export interface Image {
  id: string;
  createdBy: string;
  isUploaded: boolean;
  createdAt?: string;
  uploadedAt?: string;
  path: string;
  thumbnailPath?: string;
  isSafe: boolean;
}

export function imageFromRow(row: Row): Image {
  return {
    id: str(row.id),
    createdBy: str(row.created_by),
    isUploaded: bool(row.is_uploaded),
    createdAt: isoOrUndefined(row.created_at),
    ...(iso(row.uploaded_at) === null ? {} : { uploadedAt: iso(row.uploaded_at) as string }),
    path: str(row.path),
    ...(optStr(row.thumbnail_path) === undefined ? {} : { thumbnailPath: str(row.thumbnail_path) }),
    isSafe: bool(row.is_safe),
  };
}

export interface FeedItem {
  id: string;
  type: string;
  entities: string[];
  users: string[];
  question?: string;
  choice?: string;
  comment?: string;
  meta: Record<string, unknown>;
  createdAt?: string;
}

export function feedItemFromRow(row: Row): FeedItem {
  return {
    id: str(row.id),
    type: str(row.type),
    entities: jsonArray(row.entities),
    users: jsonArray(row.users),
    question: optStr(row.question),
    choice: optStr(row.choice),
    comment: optStr(row.comment),
    meta: jsonObject(row.meta),
    createdAt: isoOrUndefined(row.created_at),
  };
}

/** Age in whole years, 0 when the birthdate is unknown (the Go model's zero value). */
export function ageFromBirthdate(birthdate: string | undefined): number {
  if (birthdate === undefined) {
    return 0;
  }
  const born = new Date(birthdate);
  if (Number.isNaN(born.getTime())) {
    return 0;
  }
  const now = new Date();
  let age = now.getUTCFullYear() - born.getUTCFullYear();
  const monthDiff = now.getUTCMonth() - born.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getUTCDate() < born.getUTCDate())) {
    age -= 1;
  }
  return age >= 0 ? age : 0;
}
