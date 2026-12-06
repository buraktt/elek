/**
 * Admin API Worker entry point.
 *
 * Serves the same `/api/*` paths the admin SPA used to get from the TanStack
 * Start server routes (admin/src/routes/api/**), on `admin.<zone>/api/*` as a
 * separate deployment from the static admin app.
 *
 * Runtime dependencies: none. The router, D1 clients, PBKDF2 and HMAC helpers
 * are all built on WebCrypto and fetch.
 */
import type { Bindings } from "./env.ts";
import { resolveEnv } from "./secrets.ts";
import { dispatch, Router } from "./router.ts";
import { register as registerAccount } from "./account.ts";
import { register as registerAdminUsers } from "./admin-users.ts";
import { register as registerCategories } from "./categories.ts";
import { register as registerChats } from "./chats.ts";
import { register as registerDeviceTokens } from "./device-tokens.ts";
import { register as registerFollowings } from "./followings.ts";
import { register as registerIdentities } from "./identities.ts";
import { register as registerQuestions } from "./questions.ts";
import { register as registerRefreshTokens } from "./refresh-tokens.ts";
import { register as registerStatistics } from "./statistics.ts";
import { register as registerUsers } from "./users.ts";
import { register as registerVotes } from "./votes.ts";

function buildRouter(): Router {
  const router = new Router();
  registerAccount(router);
  registerAdminUsers(router);
  registerUsers(router);
  registerQuestions(router);
  registerCategories(router);
  registerVotes(router);
  registerChats(router);
  registerFollowings(router);
  registerDeviceTokens(router);
  registerRefreshTokens(router);
  registerIdentities(router);
  registerStatistics(router);
  return router;
}

const router = buildRouter();

export default {
  async fetch(request: Request, bindings: Bindings, ctx: ExecutionContext): Promise<Response> {
    return dispatch(router, request, await resolveEnv(bindings), ctx);
  },
};
