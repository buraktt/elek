/**
 * Tiny method + path router. No dependencies: the Worker only needs exact
 * segments and `:param` captures, so a compiled RegExp per route is enough.
 *
 * Patterns are written the way the SPA calls them:
 *   router.post("/api/users", handler)
 *   router.get("/api/question/:questionId", handler)
 *   router.put("/api/question/:questionId/moderate", handler)
 */
import type { Env } from "./env.ts";
import type { AdminUser } from "./auth.ts";
import { errorResponse } from "./http.ts";
import { currentAdmin, isPublicPath } from "./require-auth.ts";

export interface RouteContext {
  request: Request;
  url: URL;
  params: Record<string, string>;
  env: Env;
  ctx: ExecutionContext;
  /** Resolved by `dispatch`; null only on the public login/logout paths. */
  auth: AdminUser | null;
}

export type Handler = (context: RouteContext) => Promise<Response> | Response;

interface CompiledRoute {
  method: string;
  path: string;
  pattern: RegExp;
  keys: string[];
  handler: Handler;
}

export interface RouteMatch {
  handler: Handler;
  params: Record<string, string>;
}

function compile(path: string): { pattern: RegExp; keys: string[] } {
  const keys: string[] = [];
  const segments = normalizePath(path).split("/").filter((segment) => segment.length > 0);
  let source = "";
  for (const segment of segments) {
    source += "/";
    if (segment.startsWith(":")) {
      keys.push(segment.slice(1));
      source += "([^/]+)";
    } else {
      source += escapeRegExp(segment);
    }
  }
  return { pattern: new RegExp(`^${source || "/"}$`), keys };
}

function decodeParam(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Strip a trailing slash so `/api/users/` matches `/api/users`. */
export function normalizePath(path: string): string {
  if (path.length === 0) {
    return "/";
  }
  if (path.length > 1 && path.endsWith("/")) {
    return path.replace(/\/+$/, "") || "/";
  }
  return path;
}

export class Router {
  private readonly routes: CompiledRoute[] = [];

  add(method: string, path: string, handler: Handler): this {
    const { pattern, keys } = compile(path);
    this.routes.push({ method: method.toUpperCase(), path: normalizePath(path), pattern, keys, handler });
    return this;
  }

  get(path: string, handler: Handler): this {
    return this.add("GET", path, handler);
  }

  post(path: string, handler: Handler): this {
    return this.add("POST", path, handler);
  }

  put(path: string, handler: Handler): this {
    return this.add("PUT", path, handler);
  }

  delete(path: string, handler: Handler): this {
    return this.add("DELETE", path, handler);
  }

  /** Path match for any method; `null` when no route pattern matches. */
  matchPath(pathname: string): RouteMatch | null {
    const path = normalizePath(pathname);
    for (const route of this.routes) {
      const match = route.pattern.exec(path);
      if (!match) {
        continue;
      }
      const params: Record<string, string> = {};
      route.keys.forEach((key, index) => {
        const raw = match[index + 1];
        if (raw !== undefined) {
          params[key] = decodeParam(raw);
        }
      });
      return { handler: route.handler, params };
    }
    return null;
  }

  match(method: string, pathname: string): RouteMatch | null {
    const path = normalizePath(pathname);
    const normalizedMethod = method.toUpperCase();
    for (const route of this.routes) {
      if (route.method !== normalizedMethod) {
        continue;
      }
      const match = route.pattern.exec(path);
      if (!match) {
        continue;
      }
      const params: Record<string, string> = {};
      route.keys.forEach((key, index) => {
        const raw = match[index + 1];
        if (raw !== undefined) {
          params[key] = decodeParam(raw);
        }
      });
      return { handler: route.handler, params };
    }
    return null;
  }

  /** Methods registered for a path, used for `405 Method Not Allowed`. */
  allowedMethods(pathname: string): string[] {
    const path = normalizePath(pathname);
    const methods = this.routes.filter((route) => route.pattern.test(path)).map((route) => route.method);
    return [...new Set(methods)].sort();
  }

  get size(): number {
    return this.routes.length;
  }
}

/**
 * Dispatch a request.
 *
 * Every route except the public paths (`/api/login`, `/api/logout`) needs a
 * valid session; the cookie is validated once here and handed to the handler.
 * Handlers throw on failure; the catch mirrors the old routes, which answered
 * 500 with the thrown message.
 */
export async function dispatch(
  router: Router,
  request: Request,
  env: Env,
  ctx: ExecutionContext,
): Promise<Response> {
  const url = new URL(request.url);
  const match = router.match(request.method, url.pathname);

  if (!match) {
    const allowed = router.allowedMethods(url.pathname);
    if (allowed.length > 0) {
      return errorResponse(405, "Method not allowed", { allow: allowed.join(", ") });
    }
    return errorResponse(404, "Not found");
  }

  let auth: AdminUser | null = null;
  if (!isPublicPath(url.pathname)) {
    auth = await currentAdmin(request, env);
    if (auth === null) {
      return errorResponse(401, "Unauthorized");
    }
  }

  try {
    return await match.handler({ request, url, params: match.params, env, ctx, auth });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Internal server error";
    console.error("admin-api: unhandled error", message);
    return errorResponse(500, message);
  }
}
