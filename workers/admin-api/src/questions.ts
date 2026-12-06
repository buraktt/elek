/**
 * /api/questions, /api/questions/unmoderated, /api/questions/unmoderated-count,
 * /api/questions/categories, /api/questions/similar/<id>, /api/question/<id>,
 * /api/question/<id>/moderate and /api/random-question.
 *
 * Ported from admin/src/server/questions.ts, admin/src/server/qdrant.ts and the
 * matching route files.
 *
 * Moderation is its own table (`question_moderation`, migration 0002), because
 * it is not question approval and not `questions.target_label`:
 *
 *   isTransferModerated  -> transfer_moderated
 *   transferModeratedAt  -> transfer_moderated_at (unix ms)
 *   transferModeratedBy  -> transfer_moderated_by
 *   moderationLabels     -> moderation_labels (JSON array)
 *
 * `approved_at`/`approved_by` stay the generation/approval fields of the Go
 * model. `target_label` stays the single label the mobile API uses to choose
 * recipients. A question is unmoderated while no moderation row is marked
 * `transfer_moderated = 1`.
 */
import type { Env } from "./env.ts";
import type { Param, Row } from "./d1.ts";
import { exec, queryAll, queryOne } from "./d1.ts";
import type { Router } from "./router.ts";
import { removeQuestionVector, similarQuestionMatches, syncQuestionVector } from "./vectorize.ts";
import {
  booleanFilter,
  booleanValue,
  filtersFrom,
  intValue,
  jsonResponse,
  nonEmptyString,
  notFound,
  readJsonBody,
  stringValue,
} from "./http.ts";
import { withPermission } from "./require-auth.ts";
import { clampPage, clampPageSize, DEFAULT_PAGE_SIZE, pageOf, pageOffset } from "./pagination.ts";
import {
  likePattern,
  millisecondsFrom,
  readBool,
  readIso,
  readIsoOrNow,
  readNullableInt,
  readNullableText,
  readText,
  toJsonText,
} from "./rows.ts";

/** The columns of `questions` the admin reads; the choices live in their own table. */
const QUESTION_COLUMNS =
  "id, text, category, is_active, votes, skips, likes, dislikes, comments, created_at, created_by, updated_at, approved_at, approved_by, target_label";

/** The moderation row of the question in the same result row. */
const MODERATION_LABELS_COLUMN =
  "(SELECT moderation_labels FROM question_moderation WHERE question_id = questions.id) AS moderation_labels";
const IS_TRANSFER_MODERATED_COLUMN =
  "COALESCE((SELECT transfer_moderated FROM question_moderation WHERE question_id = questions.id), 0)";

const CHOICE_COLUMNS = "id, question_id, text, votes, label";

/** Vectorize search: the score floor and the number of similar questions listed. */
const SIMILARITY_SCORE_THRESHOLD = 0.7;
const SIMILARITY_LIMIT = 20;

export interface QuestionChoice {
  _id: string;
  text: string;
  votes: number;
  label?: string;
}

export interface QuestionListItem {
  _id: string;
  text: string;
  category: string;
  isActive: boolean;
  votes: number;
  createdAt?: string;
  createdBy: string;
}

export interface QuestionDetail {
  _id: string;
  text: string;
  choices: QuestionChoice[];
  category: string;
  isActive: boolean;
  votes: number;
  skips: number;
  likes: number;
  dislikes: number;
  createdAt: string;
  createdBy: string;
  updatedAt: string;
}

export interface UnmoderatedQuestion extends QuestionDetail {
  moderationLabels: string[];
}

/**
 * Parse the `choices` of a request body. The admin SPA sends `_id`; `id` is
 * accepted too. A choice without an id keeps the empty id here and gets a new
 * one when it is written (`replaceChoices`).
 */
export function normalizeChoices(value: unknown): QuestionChoice[] {
  const source = Array.isArray(value) ? value : [];
  const choices: QuestionChoice[] = [];
  for (const entry of source) {
    if (entry === null || typeof entry !== "object") {
      continue;
    }
    const record = entry as Record<string, unknown>;
    const id = typeof record._id === "string" ? record._id : typeof record.id === "string" ? record.id : "";
    const text = typeof record.text === "string" ? record.text : "";
    const votes = typeof record.votes === "number" && Number.isFinite(record.votes) ? Math.trunc(record.votes) : 0;
    const choice: QuestionChoice = { _id: id, text, votes };
    if (typeof record.label === "string" && record.label.length > 0) {
      choice.label = record.label;
    }
    choices.push(choice);
  }
  return choices;
}

/** One `choices` row. */
export function mapChoice(row: Row): QuestionChoice {
  const label = readNullableText(row, "label");
  return {
    _id: readText(row, "id"),
    text: readText(row, "text"),
    votes: readNullableInt(row, "votes") ?? 0,
    ...(label === null || label.length === 0 ? {} : { label }),
  };
}

/** The choices of the given questions in display order, in one query. */
async function choicesByQuestion(env: Env, questionIds: string[]): Promise<Map<string, QuestionChoice[]>> {
  const byQuestion = new Map<string, QuestionChoice[]>();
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
    const questionId = readText(row, "question_id");
    const choices = byQuestion.get(questionId) ?? [];
    choices.push(mapChoice(row));
    byQuestion.set(questionId, choices);
  }
  return byQuestion;
}

async function readChoicesOf(env: Env, questionId: string): Promise<QuestionChoice[]> {
  return (await choicesByQuestion(env, [questionId])).get(questionId) ?? [];
}

/** `moderationLabels` stored as a JSON array in `question_moderation`. */
export function readModerationLabels(row: Row): string[] {
  const stored = readNullableText(row, "moderation_labels");
  if (stored === null || stored.trim().length === 0) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(stored);
    if (Array.isArray(parsed)) {
      return parsed.filter((label): label is string => typeof label === "string");
    }
  } catch {
    return [];
  }
  return [];
}

export function mapQuestionListItem(row: Row): QuestionListItem {
  const createdAt = readIso(row, "created_at");
  return {
    _id: readText(row, "id"),
    text: readText(row, "text"),
    category: readText(row, "category"),
    isActive: readBool(row, "is_active", true),
    votes: readNullableInt(row, "votes") ?? 0,
    ...(createdAt === undefined ? {} : { createdAt }),
    createdBy: readText(row, "created_by"),
  };
}

export function mapQuestionDetail(row: Row, choices: QuestionChoice[]): QuestionDetail {
  return {
    _id: readText(row, "id"),
    text: readText(row, "text"),
    choices,
    category: readText(row, "category"),
    isActive: readBool(row, "is_active", true),
    votes: readNullableInt(row, "votes") ?? 0,
    skips: readNullableInt(row, "skips") ?? 0,
    likes: readNullableInt(row, "likes") ?? 0,
    dislikes: readNullableInt(row, "dislikes") ?? 0,
    createdAt: readIsoOrNow(row, "created_at"),
    createdBy: readText(row, "created_by"),
    updatedAt: readIsoOrNow(row, "updated_at"),
  };
}

export function mapUnmoderatedQuestion(row: Row, choices: QuestionChoice[]): UnmoderatedQuestion {
  return { ...mapQuestionDetail(row, choices), moderationLabels: readModerationLabels(row) };
}

async function questionById(env: Env, questionId: string): Promise<{ row: Row; choices: QuestionChoice[] } | null> {
  const row = await queryOne<Row>(env, `SELECT ${QUESTION_COLUMNS} FROM questions WHERE id = ?`, [questionId]);
  if (row === null) {
    return null;
  }
  return { row, choices: await readChoicesOf(env, questionId) };
}

/**
 * Make the question's `choices` rows equal to `choices`: upsert each one in
 * order, then delete the rest. A choice without an id gets a new one. The
 * statements are not atomic, so a failure part way leaves a superset of the
 * wanted choices, never fewer. An id that belongs to another question is left
 * alone (the upsert only touches rows of this question).
 */
async function replaceChoices(env: Env, questionId: string, choices: QuestionChoice[]): Promise<void> {
  const kept: string[] = [];
  for (const [position, choice] of choices.entries()) {
    const id = choice._id.length > 0 ? choice._id : crypto.randomUUID();
    kept.push(id);
    await exec(
      env,
      "INSERT INTO choices (id, question_id, text, votes, label, position) VALUES (?, ?, ?, ?, ?, ?) " +
        "ON CONFLICT (id) DO UPDATE SET text = excluded.text, votes = excluded.votes, label = excluded.label, " +
        "position = excluded.position WHERE choices.question_id = excluded.question_id",
      [id, questionId, choice.text, choice.votes, choice.label ?? null, position],
    );
  }
  const notKept = kept.length === 0 ? "" : ` AND id NOT IN (${kept.map(() => "?").join(", ")})`;
  await exec(env, `DELETE FROM choices WHERE question_id = ?${notKept}`, [questionId, ...kept]);
}

async function updateQuestionRow(
  env: Env,
  questionId: string,
  assignments: string[],
  params: Param[],
  choices?: QuestionChoice[],
): Promise<{ row: Row; choices: QuestionChoice[] } | null> {
  const existing = await queryOne<Row>(env, "SELECT id FROM questions WHERE id = ?", [questionId]);
  if (existing === null) {
    return null;
  }
  await exec(env, `UPDATE questions SET ${assignments.join(", ")} WHERE id = ?`, [...params, questionId]);
  if (choices !== undefined) {
    await replaceChoices(env, questionId, choices);
  }
  return questionById(env, questionId);
}

/**
 * The similarity index follows D1: run the write after the D1 write succeeded. A
 * failure is reported to the admin (the D1 change stays), and saving again
 * repeats the index write.
 */
async function updateIndex(write: () => Promise<void>): Promise<void> {
  try {
    await write();
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`The database was updated, but the similar-questions index was not: ${reason}`);
  }
}

interface SimilarQuestion {
  id: string;
  score: number;
  payload: {
    questionId: string;
    text: string;
    choices: QuestionChoice[];
    category: string;
    moderationLabels: string[];
  };
}

async function findSimilarQuestions(env: Env, questionId: string): Promise<SimilarQuestion[]> {
  const candidates = await similarQuestionMatches(env, questionId, SIMILARITY_LIMIT, SIMILARITY_SCORE_THRESHOLD);
  if (candidates.length === 0) {
    return [];
  }

  const ids = [...new Set(candidates.map((candidate) => candidate.questionId))];
  const placeholders = ids.map(() => "?").join(", ");
  const rows = await queryAll<Row>(
    env,
    `SELECT ${QUESTION_COLUMNS}, ${MODERATION_LABELS_COLUMN} FROM questions WHERE id IN (${placeholders})`,
    ids,
  );
  const rowsById = new Map(rows.map((row) => [readText(row, "id"), row]));
  const choicesById = await choicesByQuestion(env, ids);

  const results: SimilarQuestion[] = [];
  for (const candidate of candidates) {
    const row = rowsById.get(candidate.questionId);
    if (row === undefined) {
      // Stale vector without a question row.
      continue;
    }
    results.push({
      id: candidate.questionId,
      score: candidate.score,
      payload: {
        questionId: candidate.questionId,
        text: readText(row, "text"),
        choices: choicesById.get(candidate.questionId) ?? [],
        category: readText(row, "category"),
        moderationLabels: readModerationLabels(row),
      },
    });
  }
  return results;
}

export function register(router: Router): void {
  router.post(
    "/api/questions",
    withPermission("questions.read", async (ctx) => {
      const body = await readJsonBody(ctx.request);
      const page = clampPage(intValue(body.page, 1));
      const pageSize = clampPageSize(intValue(body.pageSize, DEFAULT_PAGE_SIZE));
      const filters = filtersFrom(body);
      const search = nonEmptyString(filters.search);
      const category = nonEmptyString(filters.category);
      const createdBy = nonEmptyString(filters.createdBy);
      const isActive = booleanFilter(filters.isActive);

      const conditions: string[] = [];
      const params: Param[] = [];
      if (search !== undefined) {
        conditions.push("text LIKE ? ESCAPE '\\'");
        params.push(likePattern(search));
      }
      if (isActive !== undefined) {
        conditions.push("is_active = ?");
        params.push(isActive ? 1 : 0);
      }
      if (category !== undefined && category !== "all") {
        conditions.push("category = ?");
        params.push(category);
      }
      if (createdBy !== undefined) {
        conditions.push("created_by = ?");
        params.push(createdBy);
      }
      const where = conditions.length > 0 ? ` WHERE ${conditions.join(" AND ")}` : "";

      const counted = await queryOne<{ total: number }>(ctx.env, `SELECT COUNT(*) AS total FROM questions${where}`, params);
      const rows = await queryAll(
        ctx.env,
        `SELECT ${QUESTION_COLUMNS} FROM questions${where} ORDER BY id DESC LIMIT ? OFFSET ?`,
        [...params, pageSize, pageOffset(page, pageSize)],
      );

      const result = pageOf(rows.map(mapQuestionListItem), counted?.total ?? 0, page, pageSize);
      return jsonResponse({
        questions: result.items,
        total: result.total,
        page: result.page,
        pageSize: result.pageSize,
        totalPages: result.totalPages,
      });
    }),
  );

  router.get(
    "/api/questions/unmoderated",
    withPermission("questions.read", async (ctx) => {
      const row = await queryOne<Row>(
        ctx.env,
        `SELECT ${QUESTION_COLUMNS}, ${MODERATION_LABELS_COLUMN} FROM questions ` +
          `WHERE ${IS_TRANSFER_MODERATED_COLUMN} = 0 ORDER BY id ASC LIMIT 1`,
      );
      if (row === null) {
        return notFound("Question not found");
      }
      const choices = await readChoicesOf(ctx.env, readText(row, "id"));
      return jsonResponse(mapUnmoderatedQuestion(row, choices));
    }),
  );

  router.get(
    "/api/questions/unmoderated-count",
    withPermission("questions.read", async (ctx) => {
      const row = await queryOne<{ count: number }>(
        ctx.env,
        `SELECT COUNT(*) AS count FROM questions WHERE ${IS_TRANSFER_MODERATED_COLUMN} = 0`,
      );
      return jsonResponse({ count: row?.count ?? 0 });
    }),
  );

  router.get(
    "/api/questions/categories",
    withPermission("questions.read", async (ctx) => {
      const rows = await queryAll<{ label: string }>(
        ctx.env,
        "SELECT label FROM categories ORDER BY id DESC LIMIT 1000",
      );
      return jsonResponse(rows.map((row) => row.label));
    }),
  );

  router.get(
    "/api/questions/similar/:questionId",
    withPermission("questions.read", async (ctx) => {
      const questionId = ctx.params.questionId ?? "";
      const exists = await questionById(ctx.env, questionId);
      if (exists === null) {
        return notFound("Question not found");
      }
      const similar = await findSimilarQuestions(ctx.env, questionId);
      return jsonResponse(similar);
    }),
  );

  router.post(
    "/api/random-question",
    withPermission("questions.read", async (ctx) => {
      const row = await queryOne<Row>(ctx.env, `SELECT ${QUESTION_COLUMNS} FROM questions ORDER BY RANDOM() LIMIT 1`);
      if (row === null) {
        return notFound("No questions available");
      }
      const choices = await readChoicesOf(ctx.env, readText(row, "id"));
      return jsonResponse(mapQuestionDetail(row, choices));
    }),
  );

  router.get(
    "/api/question/:questionId",
    withPermission("questions.read", async (ctx) => {
      const questionId = ctx.params.questionId ?? "";
      const owner = await questionById(ctx.env, questionId);
      if (owner === null) {
        return notFound("Question not found");
      }
      return jsonResponse(mapQuestionDetail(owner.row, owner.choices));
    }),
  );

  router.put(
    "/api/question/:questionId",
    withPermission("questions.write", async (ctx) => {
      const questionId = ctx.params.questionId ?? "";
      const body = await readJsonBody(ctx.request);

      const assignments: string[] = [];
      const params: Param[] = [];

      const text = stringValue(body.text);
      if (text !== undefined) {
        assignments.push("text = ?");
        params.push(text);
      }
      const category = stringValue(body.category);
      if (category !== undefined) {
        assignments.push("category = ?");
        params.push(category);
      }
      const isActive = booleanValue(body.isActive);
      if (isActive !== undefined) {
        assignments.push("is_active = ?");
        params.push(isActive ? 1 : 0);
      }
      for (const counter of ["votes", "skips", "likes", "dislikes"] as const) {
        const value = body[counter];
        if (typeof value === "number" && Number.isFinite(value)) {
          assignments.push(`${counter} = ?`);
          params.push(Math.trunc(value));
        }
      }
      assignments.push("updated_at = ?");
      params.push(Date.now());

      const updated = await updateQuestionRow(
        ctx.env,
        questionId,
        assignments,
        params,
        body.choices === undefined ? undefined : normalizeChoices(body.choices),
      );
      if (updated === null) {
        return notFound("Question not found");
      }
      // The vector depends only on the text and the choices: a request that sends
      // neither (a flag or counter edit) embeds nothing.
      if (text !== undefined || body.choices !== undefined) {
        await updateIndex(() =>
          syncQuestionVector(ctx.env, questionId, readText(updated.row, "text"), updated.choices.map((choice) => choice.text)),
        );
      }
      return jsonResponse(mapQuestionDetail(updated.row, updated.choices));
    }),
  );

  router.delete(
    "/api/question/:questionId",
    withPermission("questions.write", async (ctx) => {
      const questionId = ctx.params.questionId ?? "";
      const existing = await queryOne<Row>(ctx.env, "SELECT id FROM questions WHERE id = ?", [questionId]);
      if (existing === null) {
        return notFound("Question not found");
      }
      await exec(ctx.env, "DELETE FROM questions WHERE id = ?", [questionId]);
      await updateIndex(() => removeQuestionVector(ctx.env, questionId));
      return jsonResponse({ success: true });
    }),
  );

  router.put(
    "/api/question/:questionId/moderate",
    withPermission("questions.moderate", async (ctx) => {
      const questionId = ctx.params.questionId ?? "";
      const body = await readJsonBody(ctx.request);

      const moderated = booleanValue(body.isTransferModerated) ?? true;
      const labels = Array.isArray(body.moderationLabels)
        ? body.moderationLabels.filter((label): label is string => typeof label === "string")
        : [];
      const moderatedAt = moderated ? (millisecondsFrom(body.transferModeratedAt) ?? Date.now()) : null;
      const moderatedBy = moderated ? (stringValue(body.transferModeratedBy) ?? "") : null;

      const existing = await queryOne<Row>(ctx.env, "SELECT id FROM questions WHERE id = ?", [questionId]);
      if (existing === null) {
        return notFound("Question not found");
      }
      await exec(ctx.env, "UPDATE questions SET updated_at = ? WHERE id = ?", [Date.now(), questionId]);
      await exec(
        ctx.env,
        "INSERT INTO question_moderation " +
          "(question_id, transfer_moderated, transfer_moderated_at, transfer_moderated_by, moderation_labels) " +
          "VALUES (?, ?, ?, ?, ?) " +
          "ON CONFLICT (question_id) DO UPDATE SET transfer_moderated = excluded.transfer_moderated, " +
          "transfer_moderated_at = excluded.transfer_moderated_at, " +
          "transfer_moderated_by = excluded.transfer_moderated_by, " +
          "moderation_labels = excluded.moderation_labels",
        [questionId, moderated ? 1 : 0, moderatedAt, moderatedBy, toJsonText(labels, "[]")],
      );

      const updated = await questionById(ctx.env, questionId);
      if (updated === null) {
        return notFound("Question not found");
      }
      return jsonResponse(mapQuestionDetail(updated.row, updated.choices));
    }),
  );
}
