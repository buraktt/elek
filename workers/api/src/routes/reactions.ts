/**
 * Reaction routes, ported from cmd/api/handler/reaction/*.go and
 * pkg/service/reaction.go.
 *
 * | method | path                          | answer                            |
 * | ------ | ----------------------------- | --------------------------------- |
 * | POST   | /reaction/create              | 201 model.ReactionResponse        |
 * | POST   | /reaction/remove/{reactionId} | 204, no body                      |
 *
 * The Go mux registered the remove route as POST (`POST
 * /reaction/remove/{reactionId}`, cmd/api/main.go), so this port keeps POST even
 * though bruno/reaction sends DELETE. No client calls it today.
 *
 * A reaction row lives in the reactor's database; the likes/dislikes counters it
 * moves are denormalized on the parent (a question, a comment or a user,
 * data/reactions.ts), which is why creating a reaction is a write in two
 * databases and why an unknown parent kind is stored and changes no counter —
 * the Go service cast the request's `type` without validating it.
 */
import { ApiError } from "../core.ts";
import { tenantDatabaseOf } from "../d1.ts";
import { json, noContent, type Ctx, type Router } from "../http.ts";
import {
  adjustParentCounters,
  deleteReactionRow,
  findReaction,
  isLike,
  upsertReaction,
  type ParentCounters,
} from "../data/reactions.ts";

/** The body of the Go handler's CreateReactionRequest. */
interface CreateReactionBody {
  type?: unknown;
  parent?: unknown;
  reaction?: unknown;
}

/**
 * The Go reaction handler used the code INVALID_REQUEST (the vote and category
 * handlers used INVALID_REQUEST_BODY, hence a local helper instead of
 * routes/auth.ts `requestBody`).
 */
async function requestBody<T>(ctx: Ctx): Promise<T> {
  try {
    return await ctx.body<T>();
  } catch {
    throw new ApiError(400, "Invalid request body", { code: "INVALID_REQUEST" });
  }
}

/** The error message the Go service used for a foreign reaction; the handler mapped it to 403. */
export const NOT_OWNER_MESSAGE = "user is not the owner of the reaction";

/**
 * POST /reaction/create {type, parent, reaction}
 *
 * Go `ReactionHandler.CreateReaction`: 401 without a session, 400 INVALID_REQUEST
 * for a broken body, 500 with the error message, 201 with
 * `{parent, likes, dislikes}` on success. Repeating the same reaction answers
 * `null` with a 201 — the Go service returned `nil, nil` and the handler
 * marshalled the nil response.
 */
async function createReaction(ctx: Ctx): Promise<Response> {
  if (ctx.userId.length === 0) {
    throw new ApiError(401, "Unauthorized");
  }
  const body = await requestBody<CreateReactionBody>(ctx);
  const type = typeof body.type === "string" ? body.type : "";
  const parent = typeof body.parent === "string" ? body.parent : "";
  const reaction = typeof body.reaction === "string" ? body.reaction : "";

  const databaseId = await tenantDatabaseOf(ctx.env, ctx.userId);
  const previous = await upsertReaction(ctx.env, databaseId, ctx.userId, type, parent, reaction);

  if (previous !== null && previous.reaction === reaction) {
    // No change: the Go service answered (nil, nil).
    return json(null, 201);
  }

  let counters: ParentCounters | null;
  if (previous === null) {
    // First reaction on this parent: count the side that was picked.
    counters = await adjustParentCounters(
      ctx.env,
      type,
      parent,
      isLike(reaction) ? { likes: 1 } : { dislikes: 1 },
    );
  } else {
    // Changed reaction: count the new side, uncount the old one.
    counters = await adjustParentCounters(
      ctx.env,
      type,
      parent,
      isLike(reaction) ? { likes: 1, dislikes: -1 } : { likes: -1, dislikes: 1 },
    );
  }

  return json(
    {
      parent,
      likes: counters?.likes ?? 0,
      dislikes: counters?.dislikes ?? 0,
    },
    201,
  );
}

/**
 * POST /reaction/remove/{reactionId}
 *
 * Go `ReactionHandler.DeleteReaction`: 401 without a session, 403 FORBIDDEN when
 * the reaction belongs to somebody else, 500 with the error message otherwise,
 * 204 on success. The Go service read the reaction from the shared collection, so
 * a missing id answered 500 with the driver's "no documents" message; here the
 * row is read from the caller's database, which is the only place their reactions
 * can be, and a missing id answers 500 with a message of its own (same status).
 */
async function removeReaction(ctx: Ctx): Promise<Response> {
  if (ctx.userId.length === 0) {
    throw new ApiError(401, "Unauthorized");
  }
  const reactionId = ctx.params.reactionId ?? "";
  const databaseId = await tenantDatabaseOf(ctx.env, ctx.userId);

  const found = await findReaction(ctx.env, databaseId, reactionId);
  if (found === null) {
    throw new ApiError(500, "reaction not found");
  }
  const { reaction } = found;
  if (reaction.user !== ctx.userId) {
    throw new ApiError(403, "User is not the owner of the reaction", { code: "FORBIDDEN" });
  }

  await deleteReactionRow(ctx.env, found.databaseId, reactionId);
  // The parent counters go back by one, in the parent's database.
  await adjustParentCounters(
    ctx.env,
    reaction.type,
    reaction.parent,
    isLike(reaction.reaction) ? { likes: -1 } : { dislikes: -1 },
  );
  return noContent();
}

export function registerReactions(router: Router): void {
  router.post("/reaction/create", createReaction);
  router.post("/reaction/remove/{reactionId}", removeReaction);
}
