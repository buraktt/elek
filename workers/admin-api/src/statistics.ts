/**
 * /api/statistics.
 *
 * Ported from admin/src/routes/api/statistics.ts. The three counts used to be
 * `countDocuments` calls on one database; now they are summed over every tenant
 * database. The response keys are unchanged, and - like the old route - a
 * failure answers zeros instead of an error.
 */
import type { Env } from "./env.ts";
import type { Row } from "./d1.ts";
import { queryAll } from "./d1.ts";
import type { Router } from "./router.ts";
import { fanOut } from "./fanout.ts";
import { jsonResponse } from "./http.ts";
import { withAuth } from "./require-auth.ts";
import { readNullableInt } from "./rows.ts";

const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export interface Statistics {
  activeUsers: number;
  activeQuestions: number;
  usersCreatedLastWeek: number;
}

async function countAcrossTenants(env: Env, sql: string, params: (string | number)[] = []): Promise<number> {
  const rows = await fanOut(env, (tenant) => queryAll<Row>(env, tenant.databaseId, sql, params));
  return rows.reduce((total, row) => total + (readNullableInt(row, "count") ?? 0), 0);
}

export async function collectStatistics(env: Env): Promise<Statistics> {
  const [activeUsers, activeQuestions, usersCreatedLastWeek] = await Promise.all([
    countAcrossTenants(env, "SELECT COUNT(*) AS count FROM users WHERE is_active = 1"),
    countAcrossTenants(env, "SELECT COUNT(*) AS count FROM questions WHERE is_active = 1"),
    countAcrossTenants(env, "SELECT COUNT(*) AS count FROM users WHERE created_at >= ?", [
      Date.now() - ONE_WEEK_MS,
    ]),
  ]);
  return { activeUsers, activeQuestions, usersCreatedLastWeek };
}

export function register(router: Router): void {
  router.get(
    "/api/statistics",
    withAuth(async (ctx) => {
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
