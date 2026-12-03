/**
 * HTTP plumbing of the API Worker: a small path router with `{param}`
 * placeholders, JSON responses, error mapping and the pagination cursors the
 * clients send (`before` / `after` ISO timestamps).
 *
 * The router mirrors the Go API's `net/http` mux: same paths, same methods, 404
 * for an unknown path, 405 for a known path with the wrong method.
 */
import { ApiError, type Env } from "./core.ts";

export interface SessionUser {
  id: string;
  // Roles live in the control plane (admin_users), not in the tenant database.
  isAdmin: boolean;
}

export interface Ctx {
  request: Request;
  env: Env;
  url: URL;
  params: Record<string, string>;
  query: URLSearchParams;
  /** Set for protected routes by the dispatcher. */
  user?: SessionUser;
  /** Convenience: the authenticated user id, "" when the route is public. */
  userId: string;
  body<T = Record<string, unknown>>(): Promise<T>;
}

export type Handler = (ctx: Ctx) => Promise<Response> | Response;

export interface Route {
  method: string;
  pattern: string;
  segments: string[];
  handler: Handler;
  public: boolean;
}

export interface RouteInfo {
  method: string;
  pattern: string;
  public: boolean;
}

export class Router {
  readonly #routes: Route[] = [];

  add(method: string, pattern: string, handler: Handler, options: { public?: boolean } = {}): this {
    this.#routes.push({
      method: method.toUpperCase(),
      pattern,
      segments: splitPath(pattern),
      handler,
      public: options.public === true,
    });
    return this;
  }

  get(pattern: string, handler: Handler, options: { public?: boolean } = {}): this {
    return this.add("GET", pattern, handler, options);
  }

  post(pattern: string, handler: Handler, options: { public?: boolean } = {}): this {
    return this.add("POST", pattern, handler, options);
  }

  delete(pattern: string, handler: Handler, options: { public?: boolean } = {}): this {
    return this.add("DELETE", pattern, handler, options);
  }

  routes(): RouteInfo[] {
    return this.#routes.map((route) => ({ method: route.method, pattern: route.pattern, public: route.public }));
  }

  match(method: string, path: string): { route: Route; params: Record<string, string> } | null {
    const requested = splitPath(path);
    let pathMatched = false;
    let best: { route: Route; params: Record<string, string>; rank: number } | null = null;
    for (const route of this.#routes) {
      const params = matchSegments(route.segments, requested);
      if (params === null) {
        continue;
      }
      pathMatched = true;
      if (route.method !== method.toUpperCase()) {
        continue;
      }
      // Literal segments win over `{param}` placeholders, like ServeMux: a
      // later GET /user/blocked_users must not be shadowed by GET /user/{id}.
      const rank = route.segments.filter((segment) => !segment.startsWith("{")).length;
      if (best === null || rank > best.rank) {
        best = { route, params, rank };
      }
    }
    if (best !== null) {
      return { route: best.route, params: best.params };
    }
    if (pathMatched) {
      throw new ApiError(405, `Method ${method} not allowed`);
    }
    return null;
  }
}

function splitPath(path: string): string[] {
  return path.split("/").filter((segment) => segment.length > 0);
}

function matchSegments(pattern: string[], path: string[]): Record<string, string> | null {
  if (pattern.length !== path.length) {
    return null;
  }
  const params: Record<string, string> = {};
  for (let index = 0; index < pattern.length; index += 1) {
    const expected = pattern[index] as string;
    const actual = path[index] as string;
    if (expected.startsWith("{") && expected.endsWith("}")) {
      params[expected.slice(1, -1)] = decodeURIComponent(actual);
    } else if (expected !== actual) {
      return null;
    }
  }
  return params;
}

/** 200 with a JSON body. */
export function json(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

/** 200 with a JSON body and extra headers (cursor + cache hints). */
export function jsonWithHeaders(value: unknown, headers: Record<string, string>): Response {
  return new Response(JSON.stringify(value), {
    status: 200,
    headers: { "content-type": "application/json; charset=utf-8", ...headers },
  });
}

/** 204 No Content. */
export function noContent(): Response {
  return new Response(null, { status: 204 });
}

/** The error body of the Go API (`pkg/util/error_response`). */
export function errorResponse(error: ApiError): Response {
  const body: Record<string, unknown> = { code: error.code, message: error.message };
  if (error.data !== undefined) {
    body.data = error.data;
  }
  return json(body, error.status);
}

export function isApiError(value: unknown): value is ApiError {
  return value instanceof ApiError;
}

/** Parse a JSON request body; an empty body yields `{}` like the Go handlers' json.Unmarshal on nil. */
export async function readJson<T>(request: Request): Promise<T> {
  const text = await request.text();
  if (text.trim().length === 0) {
    return {} as T;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError(400, "invalid request body", { code: "INVALID_JSON" });
  }
}

/**
 * Page window from the `before` / `after` query parameters.
 * `before` walks backwards in time (newest first), `after` forwards; a request
 * with both prefers `after`, which is what the Go feed handler did.
 */
export interface Page {
  before: string | null;
  after: string | null;
  limit: number;
  afterOnly: boolean;
}

export function pageFromQuery(query: URLSearchParams, defaultLimit = 10, maxLimit = 50): Page {
  const after = query.get("after");
  let before = query.get("before");
  if (after !== null && after.length > 0) {
    before = null;
  }
  const requested = Number.parseInt(query.get("limit") ?? "", 10);
  const limit = Number.isFinite(requested) && requested > 0 ? Math.min(requested, maxLimit) : defaultLimit;
  return {
    before: before !== null && before.length > 0 ? before : null,
    after: after !== null && after.length > 0 ? after : null,
    limit,
    afterOnly: after !== null && after.length > 0,
  };
}

export function millisOrNull(value: string | null): number | null {
  if (value === null) {
    return null;
  }
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? null : parsed;
}

/** CORS for the admin SPA and local preview; the mobile clients ignore it. */
export function corsHeaders(origin: string | null, allowed: string): Record<string, string> {
  const allow = origin !== null && (allowed === "*" || origin === allowed) ? origin : allowed === "*" ? "*" : "";
  if (allow.length === 0) {
    return {};
  }
  return {
    "access-control-allow-origin": allow,
    "access-control-allow-methods": "GET, POST, DELETE, OPTIONS",
    "access-control-allow-headers": "authorization, content-type",
    "access-control-max-age": "86400",
    vary: "origin",
  };
}
