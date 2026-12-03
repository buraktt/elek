/**
 * /api/categories and /api/category/<categoryId>.
 *
 * Ported from admin/src/server/categories.ts.
 *
 * `POST /api/categories` is both the list request (when `page` or `pageSize` is
 * present) and the create request, exactly like the old route.
 *
 * Categories were shared by every user before the split into one database per
 * user, so admin writes fan out to every tenant database; reads resolve the
 * first tenant that owns the id. Deletes and updates touch every copy so the
 * SPA never sees a half-applied edit.
 */
import type { Env } from "./env.ts";
import type { QueryParam, Row } from "./d1.ts";
import { exec, queryAll } from "./d1.ts";
import type { Router } from "./router.ts";
import { findAllAcrossTenants, fanOutWithTenant } from "./fanout.ts";
import { listTenants } from "./registry.ts";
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
import { likePattern, readBool, readIso, readIsoOrNow, readNullableInt, readText } from "./rows.ts";

const CATEGORY_COLUMNS =
  "id, label, questions, votes, skips, created_by, created_at, updated_at, is_active";

export interface CategoryListItem {
  _id: string;
  label: string;
  questions: number;
  votes: number;
  skips: number;
  isActive: boolean;
  createdAt?: string;
  createdBy: string;
}

export interface CategoryDetail {
  _id: string;
  label: string;
  questions: number;
  votes: number;
  skips: number;
  createdBy: string;
  createdAt: string;
  isActive: boolean;
  updatedAt: string;
}

export function mapCategoryListItem(row: Row): CategoryListItem {
  const createdAt = readIso(row, "created_at");
  return {
    _id: readText(row, "id"),
    label: readText(row, "label"),
    questions: readNullableInt(row, "questions") ?? 0,
    votes: readNullableInt(row, "votes") ?? 0,
    skips: readNullableInt(row, "skips") ?? 0,
    isActive: readBool(row, "is_active", true),
    ...(createdAt === undefined ? {} : { createdAt }),
    createdBy: readText(row, "created_by"),
  };
}

export function mapCategoryDetail(row: Row): CategoryDetail {
  return {
    _id: readText(row, "id"),
    label: readText(row, "label"),
    questions: readNullableInt(row, "questions") ?? 0,
    votes: readNullableInt(row, "votes") ?? 0,
    skips: readNullableInt(row, "skips") ?? 0,
    createdBy: readText(row, "created_by"),
    createdAt: readIsoOrNow(row, "created_at"),
    isActive: readBool(row, "is_active", true),
    updatedAt: readIsoOrNow(row, "updated_at"),
  };
}

/**
 * Categories are per tenant but were global before the split: an admin-created
 * category exists once per tenant database. Merge copies by id, summing the
 * counters (the old counters were global) and keeping the earliest creation
 * date. Without this the list would show the same category once per tenant.
 */
export function mergeCategoryItems(items: CategoryListItem[]): CategoryListItem[] {
  const byId = new Map<string, CategoryListItem>();
  for (const item of items) {
    const existing = byId.get(item._id);
    if (existing === undefined) {
      byId.set(item._id, { ...item });
      continue;
    }
    existing.questions += item.questions;
    existing.votes += item.votes;
    existing.skips += item.skips;
    existing.isActive = existing.isActive || item.isActive;
    if (existing.label.length === 0) {
      existing.label = item.label;
    }
    if (existing.createdBy.length === 0) {
      existing.createdBy = item.createdBy;
    }
    if (item.createdAt !== undefined && (existing.createdAt === undefined || item.createdAt < existing.createdAt)) {
      existing.createdAt = item.createdAt;
    }
  }
  return [...byId.values()];
}

/** The old create validation, including its error messages. */
export function validateCategoryId(categoryId: string): void {
  if (categoryId.length === 0) {
    throw new Error("Category ID is required");
  }
  if (!/^[a-zA-Z]+$/.test(categoryId)) {
    throw new Error("Category ID must contain only letters");
  }
}

async function categoryById(env: Env, categoryId: string): Promise<Row | null> {
  const owner = await findAllAcrossTenants(env, async (tenant) =>
    queryAll<Row>(env, tenant.databaseId, `SELECT ${CATEGORY_COLUMNS} FROM categories WHERE id = ?`, [categoryId]),
  );
  return owner[0]?.value ?? null;
}

export function register(router: Router): void {
  router.post(
    "/api/categories",
    withAuth(async (ctx, auth) => {
      const body = await readJsonBody(ctx.request);

      if (body.page !== undefined || body.pageSize !== undefined) {
        const page = clampPage(intValue(body.page, 1));
        const pageSize = clampPageSize(intValue(body.pageSize, DEFAULT_PAGE_SIZE));
        const filters = filtersFrom(body);
        const search = nonEmptyString(filters.search);
        const isActive = booleanFilter(filters.isActive);
        const createdBy = nonEmptyString(filters.createdBy);

        const rows = await fanOutWithTenant(ctx.env, async (tenant) => {
          const conditions: string[] = [];
          const params: QueryParam[] = [];
          if (search !== undefined) {
            conditions.push("label LIKE ? ESCAPE '\\'");
            params.push(likePattern(search));
          }
          if (isActive !== undefined) {
            conditions.push("is_active = ?");
            params.push(isActive ? 1 : 0);
          }
          if (createdBy !== undefined) {
            conditions.push("created_by = ?");
            params.push(createdBy);
          }
          const where = conditions.length > 0 ? ` WHERE ${conditions.join(" AND ")}` : "";
          return queryAll<Row>(ctx.env, tenant.databaseId, `SELECT ${CATEGORY_COLUMNS} FROM categories${where}`, params);
        });

        const categories = sortByIdDesc(mergeCategoryItems(rows.map((entry) => mapCategoryListItem(entry.value))));
        const result = paginate(categories, page, pageSize);
        return jsonResponse({
          categories: result.items,
          total: result.total,
          page: result.page,
          pageSize: result.pageSize,
          totalPages: result.totalPages,
        });
      }

      const categoryId = stringValue(body._id) ?? "";
      validateCategoryId(categoryId);

      const existing = await categoryById(ctx.env, categoryId);
      if (existing !== null) {
        throw new Error("Category ID already exists");
      }

      const now = Date.now();
      const label = stringValue(body.label) ?? "";
      const questions = intValue(body.questions, 0);
      const votes = intValue(body.votes, 0);
      const skips = intValue(body.skips, 0);
      const isActive = booleanValue(body.isActive) ?? true;
      const createdBy = auth._id;

      const all = await listTenants(ctx.env);
      await Promise.all(
        all.map((tenant) =>
          exec(
            ctx.env,
            tenant.databaseId,
            "INSERT INTO categories (id, label, questions, votes, skips, created_by, created_at, updated_at, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
            [categoryId, label, questions, votes, skips, createdBy, now, now, isActive ? 1 : 0],
          ),
        ),
      );

      return jsonResponse(
        {
          _id: categoryId,
          label,
          questions,
          votes,
          skips,
          createdBy,
          createdAt: new Date(now).toISOString(),
          isActive,
          updatedAt: new Date(now).toISOString(),
        },
        { status: 201 },
      );
    }),
  );

  router.get(
    "/api/category/:categoryId",
    withAuth(async (ctx) => {
      const categoryId = ctx.params.categoryId ?? "";
      const row = await categoryById(ctx.env, categoryId);
      if (row === null) {
        return notFound("Category not found");
      }
      return jsonResponse(mapCategoryDetail(row));
    }),
  );

  router.put(
    "/api/category/:categoryId",
    withAuth(async (ctx) => {
      const categoryId = ctx.params.categoryId ?? "";
      const body = await readJsonBody(ctx.request);

      const assignments: string[] = [];
      const params: QueryParam[] = [];

      const label = stringValue(body.label);
      if (label !== undefined) {
        assignments.push("label = ?");
        params.push(label);
      }
      for (const counter of ["questions", "votes", "skips"] as const) {
        const value = body[counter];
        if (typeof value === "number" && Number.isFinite(value)) {
          assignments.push(`${counter} = ?`);
          params.push(Math.trunc(value));
        }
      }
      const isActive = booleanValue(body.isActive);
      if (isActive !== undefined) {
        assignments.push("is_active = ?");
        params.push(isActive ? 1 : 0);
      }
      assignments.push("updated_at = ?");
      params.push(Date.now());

      const owners = await findAllAcrossTenants(ctx.env, async (tenant) =>
        queryAll<Row>(ctx.env, tenant.databaseId, "SELECT id FROM categories WHERE id = ?", [categoryId]),
      );
      if (owners.length === 0) {
        return notFound("Category not found");
      }
      await Promise.all(
        owners.map((owner) =>
          exec(
            ctx.env,
            owner.tenant.databaseId,
            `UPDATE categories SET ${assignments.join(", ")} WHERE id = ?`,
            [...params, categoryId],
          ),
        ),
      );

      const row = await categoryById(ctx.env, categoryId);
      if (row === null) {
        return notFound("Category not found");
      }
      return jsonResponse(mapCategoryDetail(row));
    }),
  );

  router.delete(
    "/api/category/:categoryId",
    withAuth(async (ctx) => {
      const categoryId = ctx.params.categoryId ?? "";
      const owners = await findAllAcrossTenants(ctx.env, async (tenant) =>
        queryAll<Row>(ctx.env, tenant.databaseId, "SELECT id FROM categories WHERE id = ?", [categoryId]),
      );
      if (owners.length === 0) {
        return notFound("Category not found");
      }
      await Promise.all(
        owners.map((owner) =>
          exec(ctx.env, owner.tenant.databaseId, "DELETE FROM categories WHERE id = ?", [categoryId]),
        ),
      );
      return jsonResponse({ success: true });
    }),
  );
}
