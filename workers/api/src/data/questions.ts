/**
 * Questions: reads and the counter writes votes and reactions need. Ported from
 * pkg/data/question.go and pkg/service/question.go.
 *
 * Questions live in the shared data database (`questions`, owned by `created_by`),
 * with their choices in `choices`. Choices are read in one query per page of
 * questions.
 */
import type { Env } from "../core.ts";
import { exec, queryAll, queryOne, type Param, type Row } from "../d1.ts";
import { choiceFromRow, jsonArray, questionFromRow, str, type Choice, type Question } from "../rows.ts";

/** Every column of `questions` that is still in use, in the order of migrations/d1/0001_data.sql. */
export const QUESTION_COLUMNS =
  "id, is_active, text, category, votes, skips, likes, dislikes, comments, " +
  "created_at, created_by, updated_at, updated_by, approved_at, approved_by, sentence, target_label";

/** Every column of `choices` that is still in use. */
const CHOICE_COLUMNS = "id, question_id, text, votes, label";

/** The choices of the given questions, in display order, in one query. */
async function choicesByQuestion(env: Env, questionIds: string[]): Promise<Map<string, Choice[]>> {
  const byQuestion = new Map<string, Choice[]>();
  if (questionIds.length === 0) {
    return byQuestion;
  }
  const placeholders = questionIds.map(() => "?").join(", ");
  const rows = await queryAll<Row>(
    env,
    `SELECT ${CHOICE_COLUMNS} FROM choices WHERE question_id IN (${placeholders}) ORDER BY position, id`,
    questionIds,
  );
  for (const row of rows) {
    const questionId = str(row.question_id);
    const choices = byQuestion.get(questionId) ?? [];
    choices.push(choiceFromRow(row));
    byQuestion.set(questionId, choices);
  }
  return byQuestion;
}

/** Questions from their rows, with the choices of all of them read in one query. */
async function withChoices(env: Env, rows: Row[]): Promise<Question[]> {
  const choices = await choicesByQuestion(
    env,
    rows.map((row) => str(row.id)),
  );
  return rows.map((row) => questionFromRow(row, choices.get(str(row.id)) ?? []));
}

/** Read one question by id. */
export async function findQuestion(env: Env, id: string): Promise<Question | null> {
  if (id.length === 0) {
    return null;
  }
  const row = await queryOne<Row>(env, `SELECT ${QUESTION_COLUMNS} FROM questions WHERE id = ? LIMIT 1`, [id]);
  return row === null ? null : ((await withChoices(env, [row]))[0] ?? null);
}

/** Read several questions by id in one query. */
export async function readQuestions(env: Env, ids: string[]): Promise<Map<string, Question>> {
  const unique = [...new Set(ids.filter((id) => id.length > 0))];
  const found = new Map<string, Question>();
  if (unique.length === 0) {
    return found;
  }
  const placeholders = unique.map(() => "?").join(", ");
  const rows = await queryAll<Row>(env, `SELECT ${QUESTION_COLUMNS} FROM questions WHERE id IN (${placeholders})`, unique);
  for (const question of await withChoices(env, rows)) {
    found.set(question.id, question);
  }
  return found;
}

/** The categories and labels the user chose at onboarding (`GetQuestionFiltersByUser`). */
export async function questionFiltersOf(
  env: Env,
  userId: string,
): Promise<{ categories: string[]; labels: string[] }> {
  const row = await queryOne<Row>(env, "SELECT categories, labels FROM users WHERE id = ? LIMIT 1", [userId]);
  return { categories: jsonArray(row?.categories), labels: jsonArray(row?.labels) };
}

/** True when the user holds the badge and it has not expired (`BadgeService.HasBadges`). */
export async function hasActiveBadge(env: Env, userId: string, badge: string): Promise<boolean> {
  const rows = await queryAll<Row>(env, "SELECT badge, expires_at FROM badges WHERE user_id = ?", [userId]);
  const now = Date.now();
  return rows.some((row) => str(row.badge) === badge && (row.expires_at === null || Number(row.expires_at) > now));
}

/**
 * The oldest active question in the user's categories that the user has not
 * voted on (`pkg/data/question.go GetNextQuestion`). A question without a
 * `target_label`, or with the empty label, matches everyone; otherwise it must be
 * one of the user's labels. ksuid ids sort by creation time, so `ORDER BY id` is
 * the oldest first.
 */
export async function nextQuestionFor(
  env: Env,
  userId: string,
  categories: string[],
  labels: string[],
): Promise<Question | null> {
  if (categories.length === 0) {
    return null;
  }
  const categoryMarks = categories.map(() => "?").join(", ");
  const labelMarks = labels.map(() => "?").join(", ");
  const params: Param[] = [1, ...categories, ...labels, userId];
  const rows = await queryAll<Row>(
    env,
    `SELECT ${QUESTION_COLUMNS} FROM questions WHERE is_active = ? AND category IN (${categoryMarks}) ` +
      `AND (target_label IS NULL OR target_label = '' OR target_label IN (${labelMarks})) ` +
      "AND NOT EXISTS (SELECT 1 FROM votes WHERE votes.question_id = questions.id AND votes.user_id = ?) " +
      "ORDER BY id ASC LIMIT 1",
    params,
  );
  return rows.length === 0 ? null : ((await withChoices(env, rows))[0] ?? null);
}

/** The ids of the active catalog categories, the fallback for a user with no categories. */
async function activeCategoryIds(env: Env): Promise<string[]> {
  const rows = await queryAll<Row>(env, "SELECT id FROM categories WHERE is_active = ? ORDER BY id ASC", [1]);
  return rows.map((row) => str(row.id));
}

/** Fisher-Yates shuffle; `random` is injectable for tests. */
export function shuffled<T>(items: T[], random: () => number = Math.random): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    const value = copy[index] as T;
    copy[index] = copy[swap] as T;
    copy[swap] = value;
  }
  return copy;
}

/**
 * `QuestionService.getQuestion`: visit the user's categories in random order
 * and answer the oldest unanswered question of the first category that has one.
 * Without this, the category that happens to own the oldest question would be
 * served until it is exhausted.
 *
 * A user whose own category list is empty (onboarding skipped, or the list was
 * lost) is not locked out: every active category of the catalog is used instead.
 */
export async function nextQuestionAcrossCategories(
  env: Env,
  userId: string,
  categories: string[],
  labels: string[],
  random: () => number = Math.random,
): Promise<Question | null> {
  const candidates = categories.length > 0 ? categories : await activeCategoryIds(env);
  for (const category of shuffled(candidates, random)) {
    const question = await nextQuestionFor(env, userId, [category], labels);
    if (question !== null) {
      return question;
    }
  }
  return null;
}

/** What the caller did with a question: their choice, their reaction, their follow. */
export interface CallerQuestionState {
  /** The choice of the caller's vote row; undefined when they did not vote or skipped. */
  choice?: string;
  /** The caller's reaction on the question ("like" / "dislike"). */
  reaction?: string;
  isFollowing: boolean;
}

/** The three per-user fields of model.MyQuestion: the caller's vote, reaction and follow. */
export async function callerQuestionState(
  env: Env,
  callerId: string,
  questionId: string,
): Promise<CallerQuestionState> {
  const [voteRow, reactionRow, followingRow] = await Promise.all([
    queryOne<Row>(env, "SELECT choice_id FROM votes WHERE user_id = ? AND question_id = ? LIMIT 1", [
      callerId,
      questionId,
    ]),
    queryOne<Row>(env, "SELECT reaction FROM reactions WHERE user_id = ? AND parent_id = ? LIMIT 1", [
      callerId,
      questionId,
    ]),
    queryOne<Row>(env, "SELECT id FROM followings WHERE user_id = ? AND parent_id = ? LIMIT 1", [
      callerId,
      questionId,
    ]),
  ]);
  const choice = str(voteRow?.choice_id);
  const reaction = str(reactionRow?.reaction);
  return {
    ...(choice.length === 0 ? {} : { choice }),
    ...(reaction.length === 0 ? {} : { reaction }),
    isFollowing: followingRow !== null,
  };
}

/** The counter changes of one statement; a missing field means "unchanged". */
export interface QuestionCounterDelta {
  votes?: number;
  skips?: number;
  likes?: number;
  dislikes?: number;
  /** Vote counters of choices, kept in the `choices` table. */
  choiceVotes?: Array<{ choiceId: string; delta: number }>;
}

/**
 * Apply a counter delta to a question and answer the question after it.
 *
 * The question counters are read, changed and written back, so two writers of the
 * same question can lose one increment; the Go code serialised them with a package
 * mutex, which a Worker (many isolates) cannot do. The choice counters are
 * incremented in SQL (`votes = votes + ?`), so they do not have that problem.
 */
export async function adjustQuestionCounters(
  env: Env,
  questionId: string,
  delta: QuestionCounterDelta,
): Promise<Question | null> {
  const question = await findQuestion(env, questionId);
  if (question === null) {
    return null;
  }

  const assignments: string[] = [];
  const params: Param[] = [];
  const setCounter = (column: string, value: number): void => {
    assignments.push(`${column} = ?`);
    params.push(value);
  };
  if (delta.votes !== undefined) {
    setCounter("votes", question.votes + delta.votes);
  }
  if (delta.skips !== undefined) {
    setCounter("skips", question.skips + delta.skips);
  }
  if (delta.likes !== undefined) {
    setCounter("likes", question.likes + delta.likes);
  }
  if (delta.dislikes !== undefined) {
    setCounter("dislikes", question.dislikes + delta.dislikes);
  }
  const choiceVotes = delta.choiceVotes ?? [];

  if (assignments.length === 0 && choiceVotes.length === 0) {
    return question;
  }
  if (assignments.length > 0) {
    params.push(questionId);
    await exec(env, `UPDATE questions SET ${assignments.join(", ")} WHERE id = ?`, params);
  }
  for (const change of choiceVotes) {
    await exec(env, "UPDATE choices SET votes = votes + ? WHERE id = ? AND question_id = ?", [
      change.delta,
      change.choiceId,
      questionId,
    ]);
  }
  return (await findQuestion(env, questionId)) ?? appliedLocally(question, delta);
}

/** The question with the delta applied in memory, for a row that vanished after the update. */
function appliedLocally(before: Question, delta: QuestionCounterDelta): Question {
  const choiceDeltas = new Map<string, number>();
  for (const change of delta.choiceVotes ?? []) {
    choiceDeltas.set(change.choiceId, (choiceDeltas.get(change.choiceId) ?? 0) + change.delta);
  }
  return {
    ...before,
    votes: before.votes + (delta.votes ?? 0),
    skips: before.skips + (delta.skips ?? 0),
    likes: before.likes + (delta.likes ?? 0),
    dislikes: before.dislikes + (delta.dislikes ?? 0),
    choices: before.choices.map((choice) => ({ ...choice, votes: choice.votes + (choiceDeltas.get(choice.id) ?? 0) })),
  };
}
