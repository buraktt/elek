/**
 * Questions: reads across tenants and the counter writes votes and reactions
 * need. Ported from pkg/data/question.go and pkg/service/question.go.
 *
 * Questions are user content, so a question row lives in the database of the
 * user who created it (`created_by`). Nothing else does: the vote that answers
 * it, the reaction on it and the following of it belong to *their* owner. That
 * split is what makes the reads below interesting:
 *
 * - a question by id is a cross-tenant lookup (`fanoutFirst`);
 * - a list of questions (getMyVotes enrichment) is one query per tenant;
 * - getNextQuestion pools the questions of every tenant and picks the oldest
 *   unanswered one.
 *
 * Those are the expensive routes of the Worker; the cost is spelled out at each
 * function and in the route module headers.
 */
import type { Env } from "../core.ts";
import { exec, fanout, fanoutFirst, queryAll, queryOne, type Param, type Row } from "../d1.ts";
import {
  choiceFromRow,
  jsonArray,
  questionFromRow,
  str,
  type Choice,
  type Question,
} from "../rows.ts";

/** Every column of `questions` that is still in use, in the order of migrations/d1/0001_tenant.sql. */
export const QUESTION_COLUMNS =
  "id, is_active, text, category, votes, skips, likes, dislikes, comments, " +
  "created_at, created_by, updated_at, updated_by, approved_at, approved_by, sentence, target_label";

/** Every column of `choices` (migrations/d1/0002_tenant_choices.sql). */
const CHOICE_COLUMNS = "id, question_id, text, votes, label";

/**
 * Candidates read per page when looking for the next unanswered question. The
 * answered ones are filtered out in the Worker (their vote rows live in another
 * database), so a page can come back empty-handed and the scan continues.
 */
const NEXT_QUESTION_PAGE = 50;
/** Pages per tenant and category before the scan gives up (50 * 20 questions). */
const NEXT_QUESTION_MAX_PAGES = 20;

/**
 * The choices of the given questions, in display order, from one database.
 * One query for the whole set, so a page of questions costs one extra read.
 */
async function choicesByQuestion(env: Env, databaseId: string, questionIds: string[]): Promise<Map<string, Choice[]>> {
  const byQuestion = new Map<string, Choice[]>();
  if (questionIds.length === 0) {
    return byQuestion;
  }
  const placeholders = questionIds.map(() => "?").join(", ");
  const rows = await queryAll<Row>(
    env,
    databaseId,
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
async function withChoices(env: Env, databaseId: string, rows: Row[]): Promise<Question[]> {
  const choices = await choicesByQuestion(
    env,
    databaseId,
    rows.map((row) => str(row.id)),
  );
  return rows.map((row) => questionFromRow(row, choices.get(str(row.id)) ?? []));
}

/** Read one question from one database. The caller knows it is the owner's. */
export async function questionIn(env: Env, databaseId: string, id: string): Promise<Question | null> {
  const row = await queryOne<Row>(env, databaseId, `SELECT ${QUESTION_COLUMNS} FROM questions WHERE id = ? LIMIT 1`, [
    id,
  ]);
  return row === null ? null : ((await withChoices(env, databaseId, [row]))[0] ?? null);
}

/** A question together with the database that holds it (the creator's). */
export interface OwnedQuestion {
  databaseId: string;
  question: Question;
}

/**
 * Find the tenant database that owns questionId.
 *
 * Cost: `fanoutFirst` asks every tenant database once (`SELECT … WHERE id = ?`);
 * the tenant registry itself is cached in `d1.ts` for a minute. Questions used
 * to be in one shared collection, so this is the price of one database per user.
 */
export async function findQuestion(env: Env, id: string): Promise<OwnedQuestion | null> {
  if (id.length === 0) {
    return null;
  }
  return fanoutFirst<OwnedQuestion>(env, async (databaseId) => {
    const question = await questionIn(env, databaseId, id);
    return question === null ? null : { databaseId, question };
  });
}

/**
 * Read several questions by id in one query per tenant, wherever they live.
 *
 * Cost: one query per tenant database, always — the Worker cannot know which
 * tenant owns an id without asking. Used by GET /vote/getMyVotes for a page of
 * at most 10 votes, so the fan-out is bounded by the number of users.
 */
export async function readQuestions(env: Env, ids: string[]): Promise<Map<string, Question>> {
  const unique = [...new Set(ids.filter((id) => id.length > 0))];
  const found = new Map<string, Question>();
  if (unique.length === 0) {
    return found;
  }
  const placeholders = unique.map(() => "?").join(", ");
  const questions = await fanout<Question>(env, async (databaseId) =>
    withChoices(
      env,
      databaseId,
      await queryAll<Row>(env, databaseId, `SELECT ${QUESTION_COLUMNS} FROM questions WHERE id IN (${placeholders})`, unique),
    ),
  );
  for (const question of questions) {
    found.set(question.id, question);
  }
  return found;
}

/** The ids of every question the user has a vote row for, skips included. */
export async function votedQuestionIds(env: Env, databaseId: string, userId: string): Promise<Set<string>> {
  const rows = await queryAll<Row>(env, databaseId, "SELECT question_id FROM votes WHERE user_id = ?", [userId]);
  return new Set(rows.map((row) => str(row.question_id)));
}

/** The categories and labels the user chose at onboarding (`GetQuestionFiltersByUser`). */
export async function questionFiltersOf(
  env: Env,
  databaseId: string,
  userId: string,
): Promise<{ categories: string[]; labels: string[] }> {
  const row = await queryOne<Row>(env, databaseId, "SELECT categories, labels FROM users WHERE id = ? LIMIT 1", [
    userId,
  ]);
  return { categories: jsonArray(row?.categories), labels: jsonArray(row?.labels) };
}

/** True when the user holds one of the badges, ignoring expired ones (`BadgeService.HasBadges`). */
export async function hasActiveBadge(
  env: Env,
  databaseId: string,
  userId: string,
  badge: string,
): Promise<boolean> {
  // The badges table belongs to the badge routes; this is the one question the
  // vote flow asks it (pkg/service/question.go GetNextQuestion).
  const rows = await queryAll<Row>(env, databaseId, "SELECT badge, expires_at FROM badges WHERE user_id = ?", [
    userId,
  ]);
  const now = Date.now();
  return rows.some((row) => str(row.badge) === badge && (row.expires_at === null || Number(row.expires_at) > now));
}

/**
 * The oldest unanswered, active question of one category in one database
 * (`pkg/data/question.go GetNextQuestion`).
 *
 * The Go aggregation excluded the questions the user had already voted for with
 * a `$lookup` inside the question's own database. Here the vote rows belong to
 * the voter, so `voted` (their ids, read once) is applied in the Worker and the
 * scan walks the category in ksuid order page by page. A question without a
 * `target_label`, or with the empty label, matches everyone; otherwise it must
 * be one of the user's labels.
 */
async function nextQuestionInTenant(
  env: Env,
  databaseId: string,
  category: string,
  labels: string[],
  voted: Set<string>,
): Promise<Question | null> {
  const wanted = new Set(labels);
  let cursor = "";
  for (let page = 0; page < NEXT_QUESTION_MAX_PAGES; page += 1) {
    const params: Param[] = [category, 1];
    if (cursor.length > 0) {
      params.push(cursor);
    }
    const sql =
      `SELECT ${QUESTION_COLUMNS} FROM questions WHERE category = ? AND is_active = ?` +
      (cursor.length > 0 ? " AND id > ?" : "") +
      ` ORDER BY id LIMIT ${NEXT_QUESTION_PAGE}`;
    const rows = await queryAll<Row>(env, databaseId, sql, params);
    for (const row of rows) {
      const question = questionFromRow(row, []);
      if (voted.has(question.id)) {
        continue;
      }
      const target = question.targetLabel ?? "";
      if (target.length > 0 && !wanted.has(target)) {
        continue;
      }
      const choices = await choicesByQuestion(env, databaseId, [question.id]);
      return { ...question, choices: choices.get(question.id) ?? [] };
    }
    if (rows.length < NEXT_QUESTION_PAGE) {
      return null;
    }
    cursor = str(rows[rows.length - 1]?.id);
  }
  return null;
}

/**
 * GET /question/getNextQuestion: the next question to answer.
 *
 * Go `QuestionService.getQuestion`: try the user's categories in random order
 * (it picked one at random and recursed over the rest) and answer the first
 * question found. Cost: one fan-out over every tenant database per category
 * tried, plus the two queries in the caller's database (`votedQuestionIds`,
 * `questionFiltersOf`) the route does first.
 */
export async function nextQuestionFor(
  env: Env,
  categories: string[],
  labels: string[],
  voted: Set<string>,
): Promise<Question | null> {
  if (categories.length === 0) {
    return null;
  }
  for (const category of shuffle(categories)) {
    const candidates = await fanout<Question>(env, async (databaseId) => {
      const question = await nextQuestionInTenant(env, databaseId, category, labels, voted);
      return question === null ? [] : [question];
    });
    // ksuid ids sort by creation time, so the smallest id is the oldest
    // question — the order the Go aggregation's `$sort: {_id: 1}` produced.
    const oldest = candidates.reduce<Question | null>(
      (best, question) => (best === null || question.id < best.id ? question : best),
      null,
    );
    if (oldest !== null) {
      return oldest;
    }
  }
  return null;
}

/** Fisher-Yates over a copy: the random category order of the Go service. */
function shuffle<T>(values: T[]): T[] {
  const copy = [...values];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const other = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[other]] = [copy[other] as T, copy[index] as T];
  }
  return copy;
}

/** What the caller did with a question: their choice, their reaction, their follow. */
export interface CallerQuestionState {
  /** The choice of the caller's vote row; undefined when they did not vote or skipped. */
  choice?: string;
  /** The caller's reaction on the question ("like" / "dislike"). */
  reaction?: string;
  isFollowing: boolean;
}

/**
 * The three per-user fields of model.MyQuestion, read from the caller's own
 * database (the vote, the reaction and the following of a question all belong to
 * the user who made them): three indexed lookups in one database.
 */
export async function callerQuestionState(
  env: Env,
  callerDatabaseId: string,
  callerId: string,
  questionId: string,
): Promise<CallerQuestionState> {
  const [voteRow, reactionRow, followingRow] = await Promise.all([
    queryOne<Row>(env, callerDatabaseId, "SELECT choice_id FROM votes WHERE user_id = ? AND question_id = ? LIMIT 1", [
      callerId,
      questionId,
    ]),
    queryOne<Row>(env, callerDatabaseId, "SELECT reaction FROM reactions WHERE user_id = ? AND parent_id = ? LIMIT 1", [
      callerId,
      questionId,
    ]),
    queryOne<Row>(env, callerDatabaseId, "SELECT id FROM followings WHERE user_id = ? AND parent_id = ? LIMIT 1", [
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
 * The Go repository used `findOneAndUpdate` with `$inc`. The question counters
 * are read, changed and written back, so two writers of the same question can
 * lose one increment; the Go code serialised them with a package mutex, which a
 * Worker (many isolates) cannot do. The choice counters are incremented in SQL
 * (`votes = votes + ?`), so they do not have that problem.
 */
export async function adjustQuestionCounters(
  env: Env,
  databaseId: string,
  questionId: string,
  delta: QuestionCounterDelta,
): Promise<Question | null> {
  const question = await questionIn(env, databaseId, questionId);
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
    await exec(env, databaseId, `UPDATE questions SET ${assignments.join(", ")} WHERE id = ?`, params);
  }
  for (const change of choiceVotes) {
    await exec(env, databaseId, "UPDATE choices SET votes = votes + ? WHERE id = ? AND question_id = ?", [
      change.delta,
      change.choiceId,
      questionId,
    ]);
  }
  return (await questionIn(env, databaseId, questionId)) ?? appliedLocally(question, delta);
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
