/**
 * Route-level test harness: build the real router, call one route with a real
 * `Request`, and decode the JSON answer. Protected routes get the `userId` the
 * dispatcher would have taken from the access token (`src/index.ts`), so the
 * tests exercise handlers, data modules and SQL, not just the shapes.
 */
import { ApiError } from "../src/core.ts";
import { Router, errorResponse, readJson, type Ctx } from "../src/http.ts";
import type { Env } from "../src/core.ts";

export interface RouteAnswer {
  status: number;
  body: unknown;
  /** Raw text, for the routes that answer no body at all. */
  text: string;
}

export class TestRouter {
  readonly router = new Router();
  readonly env: Env;

  constructor(env: Env) {
    this.env = env;
  }

  /**
   * Dispatch to the matched handler. The router's 404/405 and every thrown
   * `ApiError` are rendered exactly like the Worker's dispatcher does.
   */
  async call(
    method: string,
    path: string,
    options: { body?: unknown; userId?: string } = {},
  ): Promise<RouteAnswer> {
    const url = new URL(`https://api.example.com${path}`);
    const request = new Request(url, {
      method,
      ...(options.body === undefined
        ? {}
        : { body: JSON.stringify(options.body), headers: { "content-type": "application/json" } }),
    });
    try {
      const match = this.router.match(method, url.pathname);
      if (match === null) {
        throw new ApiError(404, "Not found");
      }
      const ctx: Ctx = {
        request,
        env: this.env,
        url,
        params: match.params,
        query: url.searchParams,
        ...(options.userId === undefined ? {} : { user: { id: options.userId, isAdmin: false } }),
        userId: options.userId ?? "",
        body: <T>() => readJson<T>(request),
      };
      return answer(await match.route.handler(ctx));
    } catch (error) {
      if (error instanceof ApiError) {
        return answer(errorResponse(error));
      }
      throw error;
    }
  }
}

async function answer(response: Response): Promise<RouteAnswer> {
  const text = await response.text();
  return {
    status: response.status,
    text,
    body: text.length === 0 ? undefined : (JSON.parse(text) as unknown),
  };
}

/** The `{code, message}` body of an error answer, for assertions. */
export function errorCodeOf(result: RouteAnswer): string | undefined {
  const body = result.body as { code?: string } | undefined;
  return body?.code;
}
