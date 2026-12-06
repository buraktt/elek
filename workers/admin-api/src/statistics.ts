/**
 * /api/statistics.
 *
 * Ported from admin/src/routes/api/statistics.ts. The three counts are
 * `COUNT(*)` queries over DATA_DB. The response keys are unchanged, and - like
 * the old route - a failure answers zeros instead of an error.
 */
import type { Env } from "./env.ts";
import { queryOne } from "./d1.ts";
import type { Router } from "./router.ts";
import { jsonResponse } from "./http.ts";
import { withPermission } from "./require-auth.ts";
import { readNullableInt } from "./rows.ts";

const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export interface Statistics {
  activeUsers: number;
  activeQuestions: number;
  usersCreatedLastWeek: number;
}

async function countRows(env: Env, sql: string, params: (string | number)[] = []): Promise<number> {
  const row = await queryOne(env, sql, params);
  return (row === null ? null : readNullableInt(row, "count")) ?? 0;
}

export async function collectStatistics(env: Env): Promise<Statistics> {
  const [activeUsers, activeQuestions, usersCreatedLastWeek] = await Promise.all([
    countRows(env, "SELECT COUNT(*) AS count FROM users WHERE is_active = 1"),
    countRows(env, "SELECT COUNT(*) AS count FROM questions WHERE is_active = 1"),
    countRows(env, "SELECT COUNT(*) AS count FROM users WHERE created_at >= ?", [Date.now() - ONE_WEEK_MS]),
  ]);
  return { activeUsers, activeQuestions, usersCreatedLastWeek };
}

export function register(router: Router): void {
  router.get(
    "/api/statistics",
    withPermission("statistics.read", async (ctx) => {
      try {
        return jsonResponse(await collectStatistics(ctx.env));
      } catch (error) {
        console.error(
          "admin-api: statistics failed:",
          error instanceof Error ? error.message : String(error),
        );
        return jsonResponse({ activeUsers: 0, activeQuestions: 0, usersCreatedLastWeek: 0 });
      }
    }),
  );
}
