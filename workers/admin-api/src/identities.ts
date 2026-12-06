/**
 * /api/identities, /api/identities/create, /api/identities/providers and
 * /api/identity/<identityId>.
 *
 * Ported from admin/src/server/users.ts (identity helpers) and the matching
 * route files. `password` is never returned, matching the old `$project`.
 *
 * Identities live in DATA_DB next to the users they belong to. A (provider,
 * identity) pair is unique.
 */
import type { Param, Row } from "./d1.ts";
import { exec, queryAll, queryOne } from "./d1.ts";
import type { Router } from "./router.ts";
import { intValue, jsonResponse, notFound, readJsonBody, stringValue } from "./http.ts";
import { withPermission } from "./require-auth.ts";
import { clampPage, clampPageSize, DEFAULT_PAGE_SIZE, pageOf, pageOffset } from "./pagination.ts";
import { likePattern, readText, toJsonText } from "./rows.ts";
import { mapIdentity } from "./users.ts";
import type { Env } from "./env.ts";

const IDENTITY_COLUMNS = "id, provider, identity, user_id, data, created_at, updated_at";

function newIdentityId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(20));
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function findIdentity(env: Env, identityId: string): Promise<Row | null> {
  return queryOne<Row>(env, `SELECT ${IDENTITY_COLUMNS} FROM identities WHERE id = ?`, [identityId]);
}

export function register(router: Router): void {
  router.get(
    "/api/identities",
    withPermission("identities.read", async (ctx) => {
      const page = clampPage(intValue(ctx.url.searchParams.get("page"), 1));
      const pageSize = clampPageSize(intValue(ctx.url.searchParams.get("pageSize"), DEFAULT_PAGE_SIZE));
      const search = ctx.url.searchParams.get("search") ?? "";
      const provider = ctx.url.searchParams.get("provider") ?? "";
      const user = ctx.url.searchParams.get("user") ?? "";

      const conditions: string[] = [];
      const params: Param[] = [];
      if (search.length > 0) {
        conditions.push("(i.identity LIKE ? ESCAPE '\\' OR i.provider LIKE ? ESCAPE '\\')");
        params.push(likePattern(search), likePattern(search));
      }
      if (provider.length > 0) {
        conditions.push("i.provider = ?");
        params.push(provider);
      }
      if (user.length > 0) {
        conditions.push("i.user_id = ?");
        params.push(user);
      }
      const where = conditions.length > 0 ? ` WHERE ${conditions.join(" AND ")}` : "";

      const counted = await queryOne<{ total: number }>(
        ctx.env,
        `SELECT COUNT(*) AS total FROM identities i${where}`,
        params,
      );
      const rows = await queryAll(
        ctx.env,
        `SELECT i.id, i.provider, i.identity, i.user_id, i.data, i.created_at, i.updated_at, u.name AS user_name
         FROM identities i LEFT JOIN users u ON u.id = i.user_id${where}
         ORDER BY i.created_at DESC, i.id DESC LIMIT ? OFFSET ?`,
        [...params, pageSize, pageOffset(page, pageSize)],
      );

      const identities = rows.map((row) => {
        const identity = mapIdentity(row);
        const name = readText(row, "user_name");
        if (name.length > 0) {
          identity.userName = name;
        }
        return identity;
      });
      const result = pageOf(identities, counted?.total ?? 0, page, pageSize);
      return jsonResponse({
        identities: result.items,
        total: result.total,
        totalPages: result.totalPages,
        page: result.page,
        pageSize: result.pageSize,
      });
    }),
  );

  router.post(
    "/api/identities/create",
    withPermission("identities.write", async (ctx) => {
      const body = await readJsonBody(ctx.request);
      const provider = stringValue(body.provider) ?? "";
      const identity = stringValue(body.identity) ?? "";
      const userId = stringValue(body.user) ?? "";
      if (provider.length === 0 || identity.length === 0 || userId.length === 0) {
        throw new Error("provider, identity and user are required");
      }

      const duplicate = await queryOne<Row>(
        ctx.env,
        "SELECT id FROM identities WHERE provider = ? AND identity = ?",
        [provider, identity],
      );
      if (duplicate !== null) {
        throw new Error("Identity already exists");
      }

      const owner = await queryOne<Row>(ctx.env, "SELECT id FROM users WHERE id = ?", [userId]);
      if (owner === null) {
        throw new Error("User not found");
      }

      const now = Date.now();
      const id = newIdentityId();
      const data = body.data === undefined ? {} : body.data;
      await exec(
        ctx.env,
        "INSERT INTO identities (id, provider, identity, user_id, password, data, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        [id, provider, identity, userId, "", toJsonText(data, "{}"), now, now],
      );

      const created = mapIdentity({
        id,
        provider,
        identity,
        user_id: userId,
        data: toJsonText(data, "{}"),
        created_at: now,
        updated_at: now,
      });
      return jsonResponse(created, { status: 201 });
    }),
  );

  router.get(
    "/api/identities/providers",
    withPermission("identities.read", async (ctx) => {
      const rows = await queryAll(
        ctx.env,
        "SELECT DISTINCT provider FROM identities WHERE provider <> '' ORDER BY provider ASC",
      );
      return jsonResponse(rows.map((row) => readText(row, "provider")));
    }),
  );

  router.get(
    "/api/identity/:identityId",
    withPermission("identities.read", async (ctx) => {
      const identityId = ctx.params.identityId ?? "";
      const found = await findIdentity(ctx.env, identityId);
      if (found === null) {
        return notFound("Identity not found");
      }
      return jsonResponse(mapIdentity(found));
    }),
  );

  router.put(
    "/api/identity/:identityId",
    withPermission("identities.write", async (ctx) => {
      const identityId = ctx.params.identityId ?? "";
      const body = await readJsonBody(ctx.request);
      const found = await findIdentity(ctx.env, identityId);
      if (found === null) {
        return notFound("Identity not found");
      }

      const assignments: string[] = [];
      const params: Param[] = [];
      const provider = stringValue(body.provider);
      if (provider !== undefined) {
        assignments.push("provider = ?");
        params.push(provider);
      }
      const identity = stringValue(body.identity);
      if (identity !== undefined) {
        assignments.push("identity = ?");
        params.push(identity);
      }
      const user = stringValue(body.user);
      if (user !== undefined) {
        assignments.push("user_id = ?");
        params.push(user);
      }
      if (body.data !== undefined) {
        assignments.push("data = ?");
        params.push(toJsonText(body.data, "{}"));
      }
      assignments.push("updated_at = ?");
      params.push(Date.now());

      await exec(ctx.env, `UPDATE identities SET ${assignments.join(", ")} WHERE id = ?`, [...params, identityId]);

      const updated = await findIdentity(ctx.env, identityId);
      if (updated === null) {
        return notFound("Identity not found");
      }
      return jsonResponse(mapIdentity(updated));
    }),
  );

  router.delete(
    "/api/identity/:identityId",
    withPermission("identities.write", async (ctx) => {
      const identityId = ctx.params.identityId ?? "";
      const found = await findIdentity(ctx.env, identityId);
      if (found === null) {
        return notFound("Identity not found");
      }
      await exec(ctx.env, "DELETE FROM identities WHERE id = ?", [identityId]);
      return jsonResponse({ success: true });
    }),
  );
}
