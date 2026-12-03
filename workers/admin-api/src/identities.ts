/**
 * /api/identities, /api/identities/create, /api/identities/providers and
 * /api/identity/<identityId>.
 *
 * Ported from admin/src/server/users.ts (identity helpers) and the matching
 * route files. `password` is never returned, matching the old `$project`.
 *
 * A product identity belongs to exactly one user, so it lives in that user's
 * tenant database. Provider names are distinct across all tenants.
 */
import type { Env } from "./env.ts";
import type { QueryParam, Row } from "./d1.ts";
import { exec, queryAll, queryOne } from "./d1.ts";
import type { Router } from "./router.ts";
import { findAllAcrossTenants, findAcrossTenants, fanOut, fanOutWithTenant } from "./fanout.ts";
import { intValue, jsonResponse, notFound, readJsonBody, stringValue } from "./http.ts";
import { withAuth } from "./require-auth.ts";
import { clampPage, clampPageSize, DEFAULT_PAGE_SIZE, paginate, sortByIsoDesc } from "./pagination.ts";
import { likePattern, readText, toJsonText } from "./rows.ts";
import { mapIdentity } from "./users.ts";

const IDENTITY_COLUMNS = "id, provider, identity, user_id, data, created_at, updated_at";

interface IdentityRow {
  id: string;
  provider: string;
  identity: string;
  user_id: string;
  data: string;
  created_at: number;
  updated_at: number;
}

function newIdentityId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(20));
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function findIdentity(env: Env, identityId: string): Promise<{ databaseId: string; row: Row } | null> {
  const owner = await findAcrossTenants(env, (tenant) =>
    queryOne<Row>(env, tenant.databaseId, `SELECT ${IDENTITY_COLUMNS} FROM identities WHERE id = ?`, [identityId]),
  );
  if (owner === null) {
    return null;
  }
  return { databaseId: owner.tenant.databaseId, row: owner.value };
}

/** The tenant database that holds `userId`; identities are inserted there. */
async function tenantOfUser(env: Env, userId: string): Promise<string | null> {
  const owner = await findAcrossTenants(env, (tenant) =>
    queryOne<Row>(env, tenant.databaseId, "SELECT id FROM users WHERE id = ?", [userId]),
  );
  return owner?.tenant.databaseId ?? null;
}

export function register(router: Router): void {
  router.get(
    "/api/identities",
    withAuth(async (ctx) => {
      const page = clampPage(intValue(ctx.url.searchParams.get("page"), 1));
      const pageSize = clampPageSize(intValue(ctx.url.searchParams.get("pageSize"), DEFAULT_PAGE_SIZE));
      const search = ctx.url.searchParams.get("search") ?? "";
      const provider = ctx.url.searchParams.get("provider") ?? "";
      const user = ctx.url.searchParams.get("user") ?? "";

      const entries = await fanOutWithTenant(ctx.env, async (tenant) => {
        const conditions: string[] = [];
        const params: QueryParam[] = [];
        if (search.length > 0) {
          conditions.push("(identity LIKE ? ESCAPE '\\' OR provider LIKE ? ESCAPE '\\')");
          params.push(likePattern(search), likePattern(search));
        }
        if (provider.length > 0) {
          conditions.push("provider = ?");
          params.push(provider);
        }
        if (user.length > 0) {
          conditions.push("user_id = ?");
          params.push(user);
        }
        const where = conditions.length > 0 ? ` WHERE ${conditions.join(" AND ")}` : "";
        const rows = await queryAll<IdentityRow>(
          ctx.env,
          tenant.databaseId,
          `SELECT ${IDENTITY_COLUMNS} FROM identities${where}`,
          params,
        );

        const users = await queryAll<Row>(ctx.env, tenant.databaseId, "SELECT id, name FROM users");
        const names = new Map(users.map((entry) => [readText(entry, "id"), readText(entry, "name")]));

        return rows.map((row) => {
          const identity = mapIdentity(row as unknown as Row);
          const name = names.get(identity.user);
          if (name !== undefined && name.length > 0) {
            identity.userName = name;
          }
          return identity;
        });
      });

      const identities = sortByIsoDesc(
        entries.map((entry) => entry.value),
        (identity) => identity.createdAt,
      );
      const result = paginate(identities, page, pageSize);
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
    withAuth(async (ctx) => {
      const body = await readJsonBody(ctx.request);
      const provider = stringValue(body.provider) ?? "";
      const identity = stringValue(body.identity) ?? "";
      const userId = stringValue(body.user) ?? "";
      if (provider.length === 0 || identity.length === 0 || userId.length === 0) {
        throw new Error("provider, identity and user are required");
      }

      const duplicates = await findAllAcrossTenants(ctx.env, async (tenant) =>
        queryAll<Row>(
          ctx.env,
          tenant.databaseId,
          "SELECT id FROM identities WHERE provider = ? AND identity = ?",
          [provider, identity],
        ),
      );
      if (duplicates.length > 0) {
        throw new Error("Identity already exists");
      }

      const databaseId = await tenantOfUser(ctx.env, userId);
      if (databaseId === null) {
        throw new Error("User not found");
      }

      const now = Date.now();
      const id = newIdentityId();
      const data = body.data === undefined ? {} : body.data;
      await exec(
        ctx.env,
        databaseId,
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
    withAuth(async (ctx) => {
      const rows = await fanOut(ctx.env, async (tenant) =>
        queryAll<Row>(ctx.env, tenant.databaseId, "SELECT DISTINCT provider FROM identities"),
      );
      const providers = [...new Set(rows.map((row) => readText(row, "provider")))].filter(
        (provider) => provider.length > 0,
      );
      return jsonResponse(providers.sort());
    }),
  );

  router.get(
    "/api/identity/:identityId",
    withAuth(async (ctx) => {
      const identityId = ctx.params.identityId ?? "";
      const found = await findIdentity(ctx.env, identityId);
      if (found === null) {
        return notFound("Identity not found");
      }
      return jsonResponse(mapIdentity(found.row));
    }),
  );

  router.put(
    "/api/identity/:identityId",
    withAuth(async (ctx) => {
      const identityId = ctx.params.identityId ?? "";
      const body = await readJsonBody(ctx.request);
      const found = await findIdentity(ctx.env, identityId);
      if (found === null) {
        return notFound("Identity not found");
      }

      const assignments: string[] = [];
      const params: QueryParam[] = [];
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

      await exec(
        ctx.env,
        found.databaseId,
        `UPDATE identities SET ${assignments.join(", ")} WHERE id = ?`,
        [...params, identityId],
      );

      const updated = await queryOne<Row>(
        ctx.env,
        found.databaseId,
        `SELECT ${IDENTITY_COLUMNS} FROM identities WHERE id = ?`,
        [identityId],
      );
      if (updated === null) {
        return notFound("Identity not found");
      }
      return jsonResponse(mapIdentity(updated));
    }),
  );

  router.delete(
    "/api/identity/:identityId",
    withAuth(async (ctx) => {
      const identityId = ctx.params.identityId ?? "";
      const found = await findIdentity(ctx.env, identityId);
      if (found === null) {
        return notFound("Identity not found");
      }
      await exec(ctx.env, found.databaseId, "DELETE FROM identities WHERE id = ?", [identityId]);
      return jsonResponse({ success: true });
    }),
  );
}
