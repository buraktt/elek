/**
 * Categories, ported from pkg/data/category.go and pkg/service/category.go.
 *
 * One `categories` table in the shared data database; `label` is unique.
 */
import { ApiError, ksuid, nowMillis, type Env } from "../core.ts";
import { exec, queryAll, type Row } from "../d1.ts";
import { str } from "../rows.ts";

/** POST /category/create: one category row. A duplicate label fails with 500 and the D1 message. */
export async function createCategory(env: Env, label: string, createdBy: string): Promise<string> {
  const id = ksuid();
  const now = nowMillis();
  try {
    await exec(
      env,
      "INSERT INTO categories (id, label, questions, votes, skips, created_by, created_at, updated_at, is_active) " +
        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [id, label, 0, 0, 0, createdBy, now, now, 1],
    );
  } catch (reason) {
    throw new ApiError(500, reason instanceof Error ? reason.message : String(reason));
  }
  return id;
}

/** GET /category/listCategories: the active categories, oldest first (model.ListCategory: id and label). */
export async function listActiveCategories(env: Env): Promise<Array<{ id: string; label: string }>> {
  const rows = await queryAll<Row>(
    env,
    "SELECT id, label FROM categories WHERE is_active = ? ORDER BY created_at ASC, id ASC",
    [1],
  );
  return rows.map((row) => ({ id: str(row.id), label: str(row.label) }));
}
