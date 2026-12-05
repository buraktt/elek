/**
 * elek API Worker entry point.
 *
 * One Worker serves the mobile clients; every endpoint of the former Go API is
 * registered below. Data lives in D1 (one database per user, see `d1.ts`), the
 * admin API is a separate Worker (`workers/admin-api`), and vectors live in
 * Vectorize (`services.ts`).
 *
 * Request flow: CORS preflight -> route match -> bearer verification for
 * protected routes -> handler. Handlers throw `ApiError`; the dispatcher writes
 * the same `{code, message, data}` body the Go API wrote.
 */
import { ApiError, type Bindings, type Env } from "./core.ts";
import { resolveEnv } from "./secrets.ts";
import {
  Router,
  corsHeaders,
  errorResponse,
  isApiError,
  json,
  readJson,
  type Ctx,
  type SessionUser,
} from "./http.ts";
import { bearerToken, verifyAccessToken } from "./auth.ts";
import { registerAuth } from "./routes/auth.ts";
import { registerUsers } from "./routes/users.ts";
import { registerQuestions } from "./routes/questions.ts";
import { registerVotes } from "./routes/votes.ts";
import { registerCategories } from "./routes/categories.ts";
import { registerReactions } from "./routes/reactions.ts";
import { registerComments } from "./routes/comments.ts";
import { registerChats } from "./routes/chats.ts";
import { registerFollowings } from "./routes/followings.ts";
import { registerBlockedUsers } from "./routes/blocked-users.ts";
import { registerFeeds } from "./routes/feeds.ts";
import { registerBadges } from "./routes/badges.ts";
import { registerDevices } from "./routes/devices.ts";

function buildRouter(): Router {
  const router = new Router();
  router.get("/health", () => json({ status: "ok" }), { public: true });
  registerAuth(router);
  registerUsers(router);
  registerQuestions(router);
  registerVotes(router);
  registerCategories(router);
  registerReactions(router);
  registerComments(router);
  registerChats(router);
  registerFollowings(router);
  registerBlockedUsers(router);
  registerFeeds(router);
  registerBadges(router);
  registerDevices(router);
  return router;
}

const router = buildRouter();

/**
 * The session of an authenticated caller. Roles are a control-plane concept
 * (`admin_users` in admin-api), so the mobile API only carries the user id.
 */
function sessionOf(userId: string): SessionUser {
  return { id: userId, isAdmin: false };
}

async function handle(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const cors = corsHeaders(request.headers.get("origin"), env.ADMIN_ORIGIN ?? "*");

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: cors });
  }

  let response: Response;
  try {
    const match = router.match(request.method, url.pathname);
    if (match === null) {
      throw new ApiError(404, "Not found");
    }
    const { route, params } = match;

    const ctx: Ctx = {
      request,
      env,
      url,
      params,
      query: url.searchParams,
      userId: "",
      body: <T>() => readJson<T>(request),
    };

    if (!route.public) {
      const userId = await verifyAccessToken(env, bearerToken(request));
      ctx.user = sessionOf(userId);
      ctx.userId = userId;
    }

    response = await route.handler(ctx);
  } catch (error) {
    if (isApiError(error)) {
      response = errorResponse(error);
    } else {
      const message = error instanceof Error ? error.message : "internal error";
      const apiError = new ApiError(500, message);
      response = errorResponse(apiError);
    }
  }

  for (const [name, value] of Object.entries(cors)) {
    response.headers.set(name, value);
  }
  return response;
}

export default {
  async fetch(request: Request, bindings: Bindings): Promise<Response> {
    return handle(request, await resolveEnv(bindings));
  },
};
