/**
 * /api/votes (list only, like the old route).
 *
 * Ported from admin/src/server/votes.ts. One SQL query joins each vote with its
 * question, choice and user, applies the filters, orders by `createdAt`
 * descending and pages in SQL. The category comes from the question the vote
 * points at.
 */
import type { Param } from "./d1.ts";
import { queryAll, queryOne } from "./d1.ts";
import type { Router } from "./router.ts";
import { filtersFrom, intValue, jsonResponse, nonEmptyString, readJsonBody } from "./http.ts";
import { withPermission } from "./require-auth.ts";
import { clampPage, clampPageSize, DEFAULT_PAGE_SIZE, pageOf, pageOffset } from "./pagination.ts";
import { likePattern, readIsoOrNow, readNullableText, readText } from "./rows.ts";

export interface VoteListItem {
  _id: string;
  question: { _id: string; text: string };
  user: { _id: string; name: string };
  category: string;
  choice: { _id: string; text: string };
  createdAt: string;
}

const FROM_WHERE = `FROM votes v
  LEFT JOIN questions q ON q.id = v.question_id
  LEFT JOIN users u ON u.id = v.user_id
  LEFT JOIN choices c ON c.id = v.choice_id`;

// A vote only names a choice of its own question.
const CHOICE_TEXT = "CASE WHEN c.question_id = v.question_id THEN c.text ELSE '' END";

export function register(router: Router): void {
  router.post(
    "/api/votes",
    withPermission("votes.read", async (ctx) => {
      const body = await readJsonBody(ctx.request);
      const page = clampPage(intValue(body.page, 1));
      const pageSize = clampPageSize(intValue(body.pageSize, DEFAULT_PAGE_SIZE));
      const filters = filtersFrom(body);
      const search = nonEmptyString(filters.search);
      const userFilter = nonEmptyString(filters.user);
      const questionFilter = nonEmptyString(filters.question);
      const categoryFilter = nonEmptyString(filters.category);

      const conditions: string[] = [];
      const params: Param[] = [];
      if (userFilter !== undefined) {
        conditions.push("v.user_id = ?");
        params.push(userFilter);
      }
      if (questionFilter !== undefined) {
        conditions.push("v.question_id = ?");
        params.push(questionFilter);
      }
      if (categoryFilter !== undefined) {
        conditions.push("q.category = ?");
        params.push(categoryFilter);
      }
      if (search !== undefined) {
        conditions.push(`(q.text LIKE ? ESCAPE '\\' OR u.name LIKE ? ESCAPE '\\' OR ${CHOICE_TEXT} LIKE ? ESCAPE '\\')`);
        const pattern = likePattern(search);
        params.push(pattern, pattern, pattern);
      }
      const where = conditions.length > 0 ? ` WHERE ${conditions.join(" AND ")}` : "";

      const counted = await queryOne<{ total: number }>(ctx.env, `SELECT COUNT(*) AS total ${FROM_WHERE}${where}`, params);
      const rows = await queryAll(
        ctx.env,
        `SELECT v.id, v.user_id, v.question_id, v.choice_id, v.created_at,
           q.text AS question_text, q.category AS category, u.name AS user_name,
           ${CHOICE_TEXT} AS choice_text
         ${FROM_WHERE}${where}
         ORDER BY v.created_at DESC, v.id DESC LIMIT ? OFFSET ?`,
        [...params, pageSize, pageOffset(page, pageSize)],
      );

      const votes: VoteListItem[] = rows.map((row) => ({
        _id: readText(row, "id"),
        question: { _id: readText(row, "question_id"), text: readText(row, "question_text") },
        user: { _id: readText(row, "user_id"), name: readText(row, "user_name") },
        category: readText(row, "category"),
        choice: { _id: readNullableText(row, "choice_id") ?? "", text: readText(row, "choice_text") },
        createdAt: readIsoOrNow(row, "created_at"),
      }));
      const result = pageOf(votes, counted?.total ?? 0, page, pageSize);
      return jsonResponse({
        votes: result.items,
        total: result.total,
        page: result.page,
        pageSize: result.pageSize,
        totalPages: result.totalPages,
      });
    }),
  );
}
