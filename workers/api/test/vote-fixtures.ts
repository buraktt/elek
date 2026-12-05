/**
 * Shared fixtures for the question, vote, category and reaction route tests.
 *
 * The tests run the real handlers, the real data modules and the real SQL
 * against test/fake-d1.ts, so a renamed column or a wrong JSON shape fails here.
 * A "user" is one row in the `users` table of the shared DATA_DB; questions,
 * votes, reactions and categories are inserted straight into their tables.
 */
import type { Router } from "../src/http.ts";
import { registerCategories } from "../src/routes/categories.ts";
import { registerQuestions } from "../src/routes/questions.ts";
import { registerReactions } from "../src/routes/reactions.ts";
import { registerVotes } from "../src/routes/votes.ts";
import { World, type Row } from "./fake-d1.ts";

/** Every route module these tests exercise. */
export function registerAll(router: Router): void {
  registerQuestions(router);
  registerVotes(router);
  registerCategories(router);
  registerReactions(router);
}

export interface SeedUser {
  id: string;
  name?: string;
  /** Unix milliseconds, the schema's INTEGER birthdate. */
  birthdate?: number;
  categories?: string[];
  labels?: string[];
  profileImage?: string;
  isProfileImageSafe?: boolean;
}

/** The `users` row registration writes (POST /user/register does this in auth.test.ts). */
export function insertUser(world: World, user: SeedUser): Row {
  const now = Date.now();
  return world.insert("users", {
    id: user.id,
    is_active: 1,
    state: "done",
    name: user.name ?? "",
    birthdate: user.birthdate ?? null,
    categories: JSON.stringify(user.categories ?? []),
    labels: JSON.stringify(user.labels ?? []),
    likes: 0,
    dislikes: 0,
    comments: 0,
    chats: "[]",
    created_at: now,
    updated_at: now,
    profile_image: user.profileImage ?? "",
    is_profile_image_safe: user.isProfileImageSafe === true ? 1 : 0,
    chat_threshold: 0,
    notify_on_publish: 0,
    notify_on_follow: 0,
    notify_on_reply: 0,
  });
}

export interface SeedQuestion {
  id: string;
  createdBy: string;
  text?: string;
  category?: string;
  choices?: Array<{ id: string; text: string; votes?: number; label?: string }>;
  isActive?: boolean;
  votes?: number;
  skips?: number;
  likes?: number;
  dislikes?: number;
  comments?: number;
  createdAt?: number;
  targetLabel?: string;
}

/** A `questions` row and one `choices` row per choice, in the given order. */
export function insertQuestion(world: World, question: SeedQuestion): Row {
  const now = question.createdAt ?? Date.now();
  const row = world.insert("questions", {
    id: question.id,
    is_active: question.isActive === false ? 0 : 1,
    text: question.text ?? `text of ${question.id}`,
    category: question.category ?? "general",
    votes: question.votes ?? 0,
    skips: question.skips ?? 0,
    likes: question.likes ?? 0,
    dislikes: question.dislikes ?? 0,
    comments: question.comments ?? 0,
    created_at: now,
    created_by: question.createdBy,
    updated_at: now,
    updated_by: null,
    approved_at: null,
    approved_by: null,
    sentence: null,
    target_label: question.targetLabel ?? null,
  });
  (question.choices ?? []).forEach((choice, position) => {
    world.insert("choices", {
      id: choice.id,
      question_id: question.id,
      text: choice.text,
      votes: choice.votes ?? 0,
      label: choice.label ?? null,
      position,
    });
  });
  return row;
}

/** `[id, votes]` of the question's `choices` rows, in display order. */
export function choiceVotes(world: World, questionId: string): Array<[string, number]> {
  return world
    .rows("choices")
    .filter((row) => row.question_id === questionId)
    .sort((left, right) => Number(left.position) - Number(right.position))
    .map((row) => [String(row.id), Number(row.votes)]);
}

/** A `votes` row. */
export function insertVote(
  world: World,
  vote: { id: string; userId: string; questionId: string; choiceId?: string; createdAt?: number },
): Row {
  return world.insert("votes", {
    id: vote.id,
    user_id: vote.userId,
    question_id: vote.questionId,
    choice_id: vote.choiceId ?? null,
    created_at: vote.createdAt ?? Date.now(),
  });
}
