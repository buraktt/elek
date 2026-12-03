/**
 * Category routes, ported from cmd/api/handler/category/*.go and
 * pkg/service/category.go.
 *
 * | method | path                     | answer                       |
 * | ------ | ------------------------ | ---------------------------- |
 * | POST   | /category/create {label} | `{"id": "…"}`                |
 * | GET    | /category/listCategories | []model.ListCategory         |
 *
 * Categories were one global collection in the Go API. There is one database per
 * user now, so a category is written to every tenant database and the copies are
 * folded back on read (data/categories.ts, the same approach as
 * workers/admin-api/src/categories.ts). Both are documented there; the cost is
 * one query per tenant for a read and one insert per tenant for a write.
 *
 * The Go handler hardcoded `createdBy = "user_id"` (its own comment: "For now,
 * createdBy is hardcoded. In a real application, this would come from the
 * authenticated user"). The literal is kept so the stored rows do not silently
 * change meaning; the authenticated id is available as `ctx.userId` if the
 * clients ever need it.
 */
import { json, type Ctx, type Router } from "../http.ts";
import { createCategory, listActiveCategories } from "../data/categories.ts";
import { requestBody } from "./auth.ts";

/** The placeholder author of the Go handler. */
export const CATEGORY_CREATED_BY = "user_id";

/**
 * POST /category/create {label}
 *
 * Go `CategoryHandler.Create`: 400 INVALID_REQUEST_BODY for a broken body, 500
 * with the error message when the insert fails (a duplicate label is unique per
 * database, see data/categories.ts), `{"id": …}` on success.
 */
async function create(ctx: Ctx): Promise<Response> {
  const body = await requestBody<{ label?: unknown }>(ctx);
  const label = typeof body.label === "string" ? body.label : "";
  const id = await createCategory(ctx.env, label, CATEGORY_CREATED_BY);
  return json({ id });
}

/**
 * GET /category/listCategories — the active categories, deduplicated across
 * tenants. Go `CategoryHandler.ListAllActive`, which answered 500 with the error
 * message on a repository error.
 */
async function listCategories(ctx: Ctx): Promise<Response> {
  const categories = await listActiveCategories(ctx.env);
  // The Go repository left the slice nil for an empty cursor, so the handler
  // answered `null`; the clients read that as an empty list.
  return json(categories.length === 0 ? null : categories);
}

export function registerCategories(router: Router): void {
  router.post("/category/create", create);
  router.get("/category/listCategories", listCategories);
}
