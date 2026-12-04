/**
 * /api/questions, /api/questions/unmoderated, /api/questions/unmoderated-count,
 * /api/questions/categories, /api/questions/similar/<id>, /api/question/<id>,
 * /api/question/<id>/moderate and /api/random-question.
 *
 * Ported from admin/src/server/questions.ts, admin/src/server/qdrant.ts and the
 * matching route files.
 *
 * Moderation columns: the tenant schema has no `isTransferModerated` or
 * `moderationLabels` columns. The migration path is
 *   isTransferModerated  -> approved_at IS NOT NULL
 *   transferModeratedAt  -> approved_at (unix ms)
 *   transferModeratedBy  -> approved_by
 *   moderationLabels     -> target_label (JSON array; `json:"-"` on the Go model,
 *                           so the product API never exposes it)
 * A question counts as unmoderated while `approved_at` is NULL.
 */
import type { Env } from "./env.ts";
import type { QueryParam, Row } from "./d1.ts";
import { exec, queryAll, queryOne } from "./d1.ts";
import type { Router } from "./router.ts";
import { findAcrossTenants, fanOut, fanOutWithTenant } from "./fanout.ts";
import { tenantByDatabaseId } from "./registry.ts";
import { embedQuestion } from "./embeddings.ts";
import { queryQuestionVectors } from "./vectorize.ts";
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
import { withAuth } from "./require-auth.ts";
import { clampPage, clampPageSize, DEFAULT_PAGE_SIZE, paginate, sortByIdDesc } from "./pagination.ts";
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

const CHOICE_COLUMNS = "id, question_id, text, votes, label";

/** Similarity threshold the Qdrant query used. */
const SIMILARITY_SCORE_THRESHOLD = 0.7;
const SIMILARITY_TOP_K = 21;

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
async function choicesByQuestion(
  env: Env,
  databaseId: string,
  questionIds: string[],
): Promise<Map<string, QuestionChoice[]>> {
  const byQuestion = new Map<string, QuestionChoice[]>();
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
    const questionId = readText(row, "question_id");
    const choices = byQuestion.get(questionId) ?? [];
    choices.push(mapChoice(row));
    byQuestion.set(questionId, choices);
  }
  return byQuestion;
}

async function readChoicesOf(env: Env, databaseId: string, questionId: string): Promise<QuestionChoice[]> {
  return (await choicesByQuestion(env, databaseId, [questionId])).get(questionId) ?? [];
}

/** `moderationLabels` stored as a JSON array in `target_label`. */
export function readModerationLabels(row: Row): string[] {
  const stored = readNullableText(row, "target_label");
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

async function questionById(
  env: Env,
  questionId: string,
): Promise<{ tenantDatabaseId: string; row: Row; choices: QuestionChoice[] } | null> {
  const owner = await findAcrossTenants(env, (tenant) =>
    queryOne<Row>(env, tenant.databaseId, `SELECT ${QUESTION_COLUMNS} FROM questions WHERE id = ?`, [questionId]),
  );
  if (owner === null) {
    return null;
  }
  const tenantDatabaseId = owner.tenant.databaseId;
  return { tenantDatabaseId, row: owner.value, choices: await readChoicesOf(env, tenantDatabaseId, questionId) };
}

/**
 * Make the question's `choices` rows equal to `choices`: upsert each one in
 * order, then delete the rest. A choice without an id gets a new one. The
 * statements are not atomic, so a failure part way leaves a superset of the
 * wanted choices, never fewer. An id that belongs to another question is left
 * alone (the upsert only touches rows of this question).
 */
async function replaceChoices(
  env: Env,
  databaseId: string,
  questionId: string,
  choices: QuestionChoice[],
): Promise<void> {
  const kept: string[] = [];
  for (const [position, choice] of choices.entries()) {
    const id = choice._id.length > 0 ? choice._id : crypto.randomUUID();
    kept.push(id);
    await exec(
      env,
      databaseId,
      "INSERT INTO choices (id, question_id, text, votes, label, position) VALUES (?, ?, ?, ?, ?, ?) " +
        "ON CONFLICT (id) DO UPDATE SET text = excluded.text, votes = excluded.votes, label = excluded.label, " +
        "position = excluded.position WHERE choices.question_id = excluded.question_id",
      [id, questionId, choice.text, choice.votes, choice.label ?? null, position],
    );
  }
  const notKept = kept.length === 0 ? "" : ` AND id NOT IN (${kept.map(() => "?").join(", ")})`;
  await exec(env, databaseId, `DELETE FROM choices WHERE question_id = ?${notKept}`, [questionId, ...kept]);
}

async function updateQuestionRow(
  env: Env,
  questionId: string,
  assignments: string[],
  params: QueryParam[],
  choices?: QuestionChoice[],
): Promise<{ row: Row; choices: QuestionChoice[] } | null> {
  const owner = await findAcrossTenants(env, (tenant) =>
    queryOne<Row>(env, tenant.databaseId, `SELECT id FROM questions WHERE id = ?`, [questionId]),
  );
  if (owner === null) {
    return null;
  }
  const databaseId = owner.tenant.databaseId;
  await exec(env, databaseId, `UPDATE questions SET ${assignments.join(", ")} WHERE id = ?`, [...params, questionId]);
  if (choices !== undefined) {
    await replaceChoices(env, databaseId, questionId, choices);
  }
  const row = await queryOne<Row>(env, databaseId, `SELECT ${QUESTION_COLUMNS} FROM questions WHERE id = ?`, [
    questionId,
  ]);
  return row === null ? null : { row, choices: await readChoicesOf(env, databaseId, questionId) };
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
  const target = await questionById(env, questionId);
  if (target === null) {
    return [];
  }

  const targetChoices = target.choices;
  const vector = await embedQuestion(env, {
    text: readText(target.row, "text"),
    choices: targetChoices.map((choice) => choice.text),
    category: readText(target.row, "category"),
  });

  const tenant = await tenantByDatabaseId(env, target.tenantDatabaseId);
  if (tenant === null) {
    return [];
  }

  const matches = await queryQuestionVectors(env, vector, SIMILARITY_TOP_K);

  const candidates = matches
    .map((match) => ({
      id: match.id,
      score: match.score,
      questionId:
        typeof match.metadata.questionId === "string" ? match.metadata.questionId : match.id,
    }))
    .filter((match) => match.questionId !== questionId && match.score >= SIMILARITY_SCORE_THRESHOLD)
    .slice(0, SIMILARITY_TOP_K - 1);

  if (candidates.length === 0) {
    return [];
  }

  const ids = [...new Set(candidates.map((candidate) => candidate.questionId))];
  const placeholders = ids.map(() => "?").join(", ");
  const rows = await queryAll<Row>(
    env,
    target.tenantDatabaseId,
    `SELECT ${QUESTION_COLUMNS} FROM questions WHERE id IN (${placeholders})`,
    ids,
  );
  const rowsById = new Map(rows.map((row) => [readText(row, "id"), row]));
  const choicesById = await choicesByQuestion(env, target.tenantDatabaseId, ids);

  const results: SimilarQuestion[] = [];
  for (const candidate of candidates) {
    const row = rowsById.get(candidate.questionId);
    if (row === undefined) {
      // Stale vector without a question row.
      continue;
    }
    results.push({
      id: candidate.id,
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
    withAuth(async (ctx) => {
      const body = await readJsonBody(ctx.request);
      const page = clampPage(intValue(body.page, 1));
      const pageSize = clampPageSize(intValue(body.pageSize, DEFAULT_PAGE_SIZE));
      const filters = filtersFrom(body);
      const search = nonEmptyString(filters.search);
      const category = nonEmptyString(filters.category);
      const createdBy = nonEmptyString(filters.createdBy);
      const isActive = booleanFilter(filters.isActive);

      const rows = await fanOutWithTenant(ctx.env, async (tenant) => {
        const conditions: string[] = [];
        const params: QueryParam[] = [];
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
        return queryAll<Row>(ctx.env, tenant.databaseId, `SELECT ${QUESTION_COLUMNS} FROM questions${where}`, params);
      });

      const questions = sortByIdDesc(rows.map((entry) => mapQuestionListItem(entry.value)));
      const result = paginate(questions, page, pageSize);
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
    withAuth(async (ctx) => {
      const candidates = await fanOutWithTenant(ctx.env, async (tenant) =>
        queryAll<Row>(
          ctx.env,
          tenant.databaseId,
          `SELECT ${QUESTION_COLUMNS} FROM questions WHERE approved_at IS NULL ORDER BY id ASC LIMIT 1`,
        ),
      );

      let next: { databaseId: string; row: Row } | undefined;
      let nextId = "";
      for (const candidate of candidates) {
        const candidateId = readText(candidate.value, "id");
        if (next === undefined || candidateId < nextId) {
          next = { databaseId: candidate.tenant.databaseId, row: candidate.value };
          nextId = candidateId;
        }
      }
      if (next === undefined) {
        return notFound("Question not found");
      }
      return jsonResponse(mapUnmoderatedQuestion(next.row, await readChoicesOf(ctx.env, next.databaseId, nextId)));
    }),
  );

  router.get(
    "/api/questions/unmoderated-count",
    withAuth(async (ctx) => {
      const counts = await fanOut(ctx.env, async (tenant) =>
        queryAll<{ count: number }>(
          ctx.env,
          tenant.databaseId,
          "SELECT COUNT(*) AS count FROM questions WHERE approved_at IS NULL",
        ),
      );
      const count = counts.reduce((total, row) => total + (readNullableInt(row as unknown as Row, "count") ?? 0), 0);
      return jsonResponse({ count });
    }),
  );

  router.get(
    "/api/questions/categories",
    withAuth(async (ctx) => {
      const rows = await fanOut(ctx.env, async (tenant) =>
        queryAll<Row>(ctx.env, tenant.databaseId, "SELECT id, label FROM categories"),
      );
      // An admin-created category exists once per tenant; dedupe before mapping
      // to the label list the SPA's category picker uses.
      const labels = new Map<string, string>();
      for (const row of rows) {
        const id = readText(row, "id");
        if (!labels.has(id)) {
          labels.set(id, readText(row, "label"));
        }
      }
      const categories = sortByIdDesc([...labels].map(([id, label]) => ({ _id: id, label }))).slice(0, 1000);
      return jsonResponse([...new Set(categories.map((category) => category.label))]);
    }),
  );

  router.get(
    "/api/questions/similar/:questionId",
    withAuth(async (ctx) => {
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
    withAuth(async (ctx) => {
      const candidates = await fanOutWithTenant(ctx.env, async (tenant) =>
        queryAll<Row>(ctx.env, tenant.databaseId, `SELECT ${QUESTION_COLUMNS} FROM questions ORDER BY RANDOM() LIMIT 1`),
      );
      const picked = candidates[Math.floor(Math.random() * candidates.length)];
      if (picked === undefined) {
        return notFound("No questions available");
      }
      const choices = await readChoicesOf(ctx.env, picked.tenant.databaseId, readText(picked.value, "id"));
      return jsonResponse(mapQuestionDetail(picked.value, choices));
    }),
  );

  router.get(
    "/api/question/:questionId",
    withAuth(async (ctx) => {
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
    withAuth(async (ctx) => {
      const questionId = ctx.params.questionId ?? "";
      const body = await readJsonBody(ctx.request);

      const assignments: string[] = [];
      const params: QueryParam[] = [];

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
      return jsonResponse(mapQuestionDetail(updated.row, updated.choices));
    }),
  );

  router.delete(
    "/api/question/:questionId",
    withAuth(async (ctx) => {
      const questionId = ctx.params.questionId ?? "";
      const owner = await findAcrossTenants(ctx.env, (tenant) =>
        queryOne<Row>(ctx.env, tenant.databaseId, "SELECT id FROM questions WHERE id = ?", [questionId]),
      );
      if (owner === null) {
        return notFound("Question not found");
      }
      await exec(ctx.env, owner.tenant.databaseId, "DELETE FROM questions WHERE id = ?", [questionId]);
      return jsonResponse({ success: true });
    }),
  );

  router.put(
    "/api/question/:questionId/moderate",
    withAuth(async (ctx) => {
      const questionId = ctx.params.questionId ?? "";
      const body = await readJsonBody(ctx.request);

      const moderated = booleanValue(body.isTransferModerated) ?? true;
      const labels = Array.isArray(body.moderationLabels)
        ? body.moderationLabels.filter((label): label is string => typeof label === "string")
        : [];
      const moderatedAt = moderated ? (millisecondsFrom(body.transferModeratedAt) ?? Date.now()) : null;
      const moderatedBy = moderated ? (stringValue(body.transferModeratedBy) ?? "") : null;

      const updated = await updateQuestionRow(
        ctx.env,
        questionId,
        ["approved_at = ?", "approved_by = ?", "target_label = ?", "updated_at = ?"],
        [moderatedAt, moderatedBy, toJsonText(labels, "[]"), Date.now()],
      );
      if (updated === null) {
        return notFound("Question not found");
      }
      return jsonResponse(mapQuestionDetail(updated.row, updated.choices));
    }),
  );
}
