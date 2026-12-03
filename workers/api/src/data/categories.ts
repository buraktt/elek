/**
 * Categories, ported from pkg/data/category.go and pkg/service/category.go.
 *
 * The Go categories were one global collection; with one database per user the
 * only way to keep them global is to write a copy into every tenant database and
 * to fold the copies back on read. This is the same approach the admin API uses
 * (workers/admin-api/src/categories.ts, fanout.ts), so both front doors see the
 * same list:
 *
 * - create: one id and one timestamp, inserted into every tenant database;
 * - read: one query per tenant, merged by id (the copies share the id, so the
 *   list does not repeat a category once per user) and ordered by creation time,
 *   which is the insertion order the Mongo collection returned
 *   (`pkg/data/d1/category.go` orders the same way).
 *
 * The counters (`questions`, `votes`, `skips`) are summed over the copies even
 * though model.ListCategory only serializes id and label: the merge has to pick
 * one value per field anyway, and the sum is what the admin API shows.
 *
 * Cost: every category write and read touches every tenant database. That is
 * acceptable for a handful of categories; it would not be for user content.
 */
import { ApiError, ksuid, nowMillis, type Env } from "../core.ts";
import { exec, fanout, listTenants, queryAll, type Row } from "../d1.ts";
import { bool, num, str } from "../rows.ts";

/** Every column of `categories` (migrations/d1/0001_tenant.sql). */
export const CATEGORY_COLUMNS =
  "id, label, questions, votes, skips, created_by, updated_by, created_at, updated_at, is_active";

/** One copy of a category, as one tenant database holds it. */
export interface CategoryCopy {
  id: string;
  label: string;
  questions: number;
  votes: number;
  skips: number;
  createdBy: string;
  createdAt?: string;
  isActive: boolean;
}

function categoryCopyFromRow(row: Row): CategoryCopy {
  const createdAt = Number(row.created_at ?? 0);
  return {
    id: str(row.id),
    label: str(row.label),
    questions: num(row.questions),
    votes: num(row.votes),
    skips: num(row.skips),
    createdBy: str(row.created_by),
    ...(createdAt === 0 ? {} : { createdAt: new Date(createdAt).toISOString() }),
    isActive: bool(row.is_active),
  };
}

/**
 * One logical category out of its per-tenant copies: same id, counters summed,
 * earliest creation date, first non-empty label. Copies created by one write are
 * identical, so the sums are a safety net for an edit applied to a subset
 * (the admin API updates every copy, a partial failure can leave two behind).
 */
export function foldCategoryCopies(copies: CategoryCopy[]): CategoryCopy[] {
  const byId = new Map<string, CategoryCopy>();
  for (const copy of copies) {
    const existing = byId.get(copy.id);
    if (existing === undefined) {
      byId.set(copy.id, { ...copy });
      continue;
    }
    existing.questions += copy.questions;
    existing.votes += copy.votes;
    existing.skips += copy.skips;
    existing.isActive = existing.isActive || copy.isActive;
    if (existing.label.length === 0) {
      existing.label = copy.label;
    }
    if (existing.createdBy.length === 0) {
      existing.createdBy = copy.createdBy;
    }
    if (copy.createdAt !== undefined && (existing.createdAt === undefined || copy.createdAt < existing.createdAt)) {
      existing.createdAt = copy.createdAt;
    }
  }
  const folded = [...byId.values()];
  // pkg/data/d1/category.go: `ORDER BY created_at ASC, id ASC`, the insertion
  // order of the Mongo collection it replaced.
  folded.sort((left, right) => {
    const leftTime = left.createdAt ?? "";
    const rightTime = right.createdAt ?? "";
    if (leftTime !== rightTime) {
      return leftTime < rightTime ? -1 : 1;
    }
    return left.id < right.id ? -1 : left.id > right.id ? 1 : 0;
  });
  return folded;
}

/**
 * POST /category/create: one category, written to every tenant database.
 *
 * A label is unique per database (ux_categories_label), so a partially applied
 * create (a tenant that failed) is possible and a duplicate label fails per
 * tenant. There is no transaction across databases; the Go handler answered
 * every repository error with 500 and the message of the error, so a failed copy
 * is re-thrown as a 500 with the D1 message (d1.ts reports D1 failures as 502).
 */
export async function createCategory(env: Env, label: string, createdBy: string): Promise<string> {
  const id = ksuid();
  const now = nowMillis();
  const tenants = [...(await listTenants(env)).values()];

  const results = await Promise.allSettled(
    tenants.map((tenant) =>
      exec(
        env,
        tenant.databaseId,
        "INSERT INTO categories (id, label, questions, votes, skips, created_by, created_at, updated_at, is_active) " +
          "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [id, label, 0, 0, 0, createdBy, now, now, 1],
      ),
    ),
  );

  const failure = results.find((result): result is PromiseRejectedResult => result.status === "rejected");
  if (failure !== undefined) {
    const reason: unknown = failure.reason;
    throw new ApiError(500, reason instanceof Error ? reason.message : String(reason));
  }
  return id;
}

/**
 * GET /category/listCategories: the active categories of every tenant, folded
 * back into one list (model.ListCategory: id and label only).
 *
 * Cost: one query per tenant database, in parallel.
 */
export async function listActiveCategories(env: Env): Promise<Array<{ id: string; label: string }>> {
  const copies = await fanout<CategoryCopy>(env, async (databaseId) => {
    const rows = await queryAll<Row>(
      env,
      databaseId,
      `SELECT id, label, questions, votes, skips, created_by, created_at, is_active FROM categories ` +
        "WHERE is_active = ? ORDER BY created_at ASC, id ASC",
      [1],
    );
    return rows.map(categoryCopyFromRow);
  });
  return foldCategoryCopies(copies).map((category) => ({ id: category.id, label: category.label }));
}
