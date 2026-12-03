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
  readJsonArray,
  readNullableInt,
  readNullableText,
  readText,
  toJsonText,
} from "./rows.ts";

const QUESTION_COLUMNS =
  "id, text, choices, category, is_active, votes, skips, likes, dislikes, comments, created_at, created_by, updated_at, approved_at, approved_by, target_label";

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
 * Choices are JSON text. The admin writes `_id`; a Go-written row may use `id`,
 * so both are accepted on read and `_id` is written back.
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

export function readChoices(row: Row): QuestionChoice[] {
  return normalizeChoices(readJsonArray<unknown>(row, "choices"));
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

export function mapQuestionDetail(row: Row): QuestionDetail {
  return {
    _id: readText(row, "id"),
    text: readText(row, "text"),
    choices: readChoices(row),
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

export function mapUnmoderatedQuestion(row: Row): UnmoderatedQuestion {
  return { ...mapQuestionDetail(row), moderationLabels: readModerationLabels(row) };
}

async function questionById(env: Env, questionId: string): Promise<{ tenantDatabaseId: string; row: Row } | null> {
  const owner = await findAcrossTenants(env, (tenant) =>
    queryOne<Row>(env, tenant.databaseId, `SELECT ${QUESTION_COLUMNS} FROM questions WHERE id = ?`, [questionId]),
  );
  if (owner === null) {
    return null;
  }
  return { tenantDatabaseId: owner.tenant.databaseId, row: owner.value };
}

async function updateQuestionRow(
  env: Env,
  questionId: string,
  assignments: string[],
  params: QueryParam[],
): Promise<Row | null> {
  const owner = await findAcrossTenants(env, (tenant) =>
    queryOne<Row>(env, tenant.databaseId, `SELECT id FROM questions WHERE id = ?`, [questionId]),
  );
  if (owner === null) {
    return null;
  }
  await exec(env, owner.tenant.databaseId, `UPDATE questions SET ${assignments.join(", ")} WHERE id = ?`, [
    ...params,
    questionId,
  ]);
  return queryOne<Row>(env, owner.tenant.databaseId, `SELECT ${QUESTION_COLUMNS} FROM questions WHERE id = ?`, [
    questionId,
  ]);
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

  const targetChoices = readChoices(target.row);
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
        choices: readChoices(row),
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
      const candidates = await fanOut(ctx.env, async (tenant) =>
        queryAll<Row>(
          ctx.env,
          tenant.databaseId,
          `SELECT ${QUESTION_COLUMNS} FROM questions WHERE approved_at IS NULL ORDER BY id ASC LIMIT 1`,
        ),
      );

      let next: Row | undefined;
      let nextId = "";
      for (const candidate of candidates) {
        const candidateId = readText(candidate, "id");
        if (next === undefined || candidateId < nextId) {
          next = candidate;
          nextId = candidateId;
        }
      }
      if (next === undefined) {
        return notFound("Question not found");
      }
      return jsonResponse(mapUnmoderatedQuestion(next));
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
      const rows = await fanOut(ctx.env, async (tenant) =>
        queryAll<Row>(ctx.env, tenant.databaseId, `SELECT ${QUESTION_COLUMNS} FROM questions ORDER BY RANDOM() LIMIT 1`),
      );
      const row = rows[Math.floor(Math.random() * rows.length)];
      if (row === undefined) {
        return notFound("No questions available");
      }
      return jsonResponse(mapQuestionDetail(row));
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
      return jsonResponse(mapQuestionDetail(owner.row));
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
      if (body.choices !== undefined) {
        assignments.push("choices = ?");
        params.push(toJsonText(normalizeChoices(body.choices), "[]"));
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

      const updated = await updateQuestionRow(ctx.env, questionId, assignments, params);
      if (updated === null) {
        return notFound("Question not found");
      }
      return jsonResponse(mapQuestionDetail(updated));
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
      const detail = mapQuestionDetail(updated);
      return jsonResponse(detail);
    }),
  );
}
