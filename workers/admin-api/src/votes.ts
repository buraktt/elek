/**
 * /api/votes (list only, like the old route).
 *
 * Ported from admin/src/server/votes.ts. Each tenant is queried for its votes,
 * questions and users, the three are joined in memory (the old aggregation used
 * `$lookup`), then the merged list is sorted by `createdAt` descending and
 * paginated.
 *
 * The Mongo vote carried its own `category`; the tenant schema does not, so the
 * category comes from the question the vote points at.
 */
import type { Env } from "./env.ts";
import type { Row } from "./d1.ts";
import { queryAll } from "./d1.ts";
import type { Router } from "./router.ts";
import { fanOutWithTenant } from "./fanout.ts";
import { filtersFrom, intValue, jsonResponse, nonEmptyString, readJsonBody } from "./http.ts";
import { withAuth } from "./require-auth.ts";
import { clampPage, clampPageSize, DEFAULT_PAGE_SIZE, paginate, sortByIsoDesc } from "./pagination.ts";
import { readIsoOrNow, readJsonArray, readNullableText, readText } from "./rows.ts";
import { normalizeChoices } from "./questions.ts";
import type { QuestionChoice } from "./questions.ts";

export interface VoteListItem {
  _id: string;
  question: { _id: string; text: string };
  user: { _id: string; name: string };
  category: string;
  choice: { _id: string; text: string };
  createdAt: string;
}

interface VoteRow {
  id: string;
  user_id: string;
  question_id: string;
  choice_id: string | null;
  created_at: number;
}

interface QuestionJoinRow {
  id: string;
  text: string;
  category: string;
  choices: string;
}

interface UserJoinRow {
  id: string;
  name: string;
}

function choiceText(choices: QuestionChoice[], choiceId: string): string {
  return choices.find((choice) => choice._id === choiceId)?.text ?? "";
}

async function loadTenantVotes(env: Env, databaseId: string): Promise<VoteListItem[]> {
  const [votes, questions, users] = await Promise.all([
    queryAll<VoteRow>(
      env,
      databaseId,
      "SELECT id, user_id, question_id, choice_id, created_at FROM votes",
    ),
    queryAll<QuestionJoinRow>(env, databaseId, "SELECT id, text, category, choices FROM questions"),
    queryAll<UserJoinRow>(env, databaseId, "SELECT id, name FROM users"),
  ]);

  const questionsById = new Map(questions.map((question) => [String(question.id), question]));
  const usersById = new Map(users.map((user) => [String(user.id), user]));

  return votes.map((vote) => {
    const row = vote as unknown as Row;
    const questionId = readText(row, "question_id");
    const userId = readText(row, "user_id");
    const choiceId = readNullableText(row, "choice_id") ?? "";
    const question = questionsById.get(questionId);
    const user = usersById.get(userId);
    const choices = question === undefined ? [] : normalizeChoices(readJsonArray<unknown>(question as unknown as Row, "choices"));

    return {
      _id: readText(row, "id"),
      question: { _id: questionId, text: question?.text ?? "" },
      user: { _id: userId, name: user?.name ?? "" },
      category: question?.category ?? "",
      choice: { _id: choiceId, text: choiceText(choices, choiceId) },
      createdAt: readIsoOrNow(row, "created_at"),
    };
  });
}

export function register(router: Router): void {
  router.post(
    "/api/votes",
    withAuth(async (ctx) => {
      const body = await readJsonBody(ctx.request);
      const page = clampPage(intValue(body.page, 1));
      const pageSize = clampPageSize(intValue(body.pageSize, DEFAULT_PAGE_SIZE));
      const filters = filtersFrom(body);
      const search = nonEmptyString(filters.search)?.toLowerCase();
      const userFilter = nonEmptyString(filters.user);
      const questionFilter = nonEmptyString(filters.question);
      const categoryFilter = nonEmptyString(filters.category);

      const entries = await fanOutWithTenant(ctx.env, async (tenant) => loadTenantVotes(ctx.env, tenant.databaseId));

      const votes = entries
        .map((entry) => entry.value)
        .filter((vote) => {
          if (userFilter !== undefined && vote.user._id !== userFilter) {
            return false;
          }
          if (questionFilter !== undefined && vote.question._id !== questionFilter) {
            return false;
          }
          if (categoryFilter !== undefined && vote.category !== categoryFilter) {
            return false;
          }
          if (search !== undefined) {
            const haystack = `${vote.question.text}\n${vote.user.name}\n${vote.choice.text}`.toLowerCase();
            if (!haystack.includes(search)) {
              return false;
            }
          }
          return true;
        });

      const sorted = sortByIsoDesc(votes, (vote) => vote.createdAt);
      const result = paginate(sorted, page, pageSize);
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
