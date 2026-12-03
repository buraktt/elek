/**
 * Question routes, ported from cmd/api/handler/question/*.go and
 * pkg/service/question.go.
 *
 * | method | path                                | answer                        |
 * | ------ | ----------------------------------- | ----------------------------- |
 * | GET    | /question/getLastQuestion           | model.MyQuestion or `null`    |
 * | GET    | /question/getNextQuestion           | model.NextQuestion            |
 * | GET    | /question/{questionId}/forVote      | model.NextQuestion            |
 * | GET    | /question/{questionId}              | model.MyQuestion              |
 *
 * Questions are user content and live in the creator's database, so two of the
 * four routes are cross-tenant reads (`data/questions.ts findQuestion` is a
 * fan-out over every tenant database) and the per-user fields of MyQuestion —
 * the caller's vote, reaction and follow — are three lookups in the caller's own
 * database (`callerQuestionState`).
 *
 * Differences to the Go API, all of them forced by the platform:
 * - the getNextQuestion gate on the daily vote count read and wrote Redis, which
 *   does not exist here, so only the badge gate (a row in the caller's database)
 *   is checked. The Go code created the "kurtlu" badge after 100 votes a day;
 *   nothing recreates that, so in practice the gate never fires.
 * - the Go handlers answered 500 for every repository error; a D1/Vectorize
 *   failure surfaces as 502 from `d1.ts`/`services.ts`. Everything the handlers
 *   decided themselves (400/403/404 and the error codes) is identical.
 * - rate limiting and Sentry have no Worker equivalent and are not replaced.
 */
import { ApiError, type Env } from "../core.ts";
import { tenantDatabaseOf } from "../d1.ts";
import { json, type Ctx, type Router } from "../http.ts";
import type { Question, User } from "../rows.ts";
import { readUser } from "../data/users-read.ts";
import { visibleProfileImage } from "./users.ts";
import {
  callerQuestionState,
  findQuestion,
  hasActiveBadge,
  nextQuestionFor,
  questionFiltersOf,
  votedQuestionIds,
  type CallerQuestionState,
  type OwnedQuestion,
} from "../data/questions.ts";
import { latestVote } from "../data/votes.ts";

/** model.BadgeVoteNotAllowed: the badge that stops a user from voting. */
export const BADGE_VOTE_NOT_ALLOWED = "kurtlu";
/** model.ErrBadge's message, the body of the 400 the Go handler wrote. */
const BADGE_ERROR_MESSAGE = "badge error";
/** Error code of the Go `model.ErrCodeBadgeNotSatisfied`. */
const BADGE_NOT_SATISFIED = "BADGE_NOT_SATISFIED";

/** model.NextQuestion (GET /question/getNextQuestion, /question/{id}/forVote). */
export function nextQuestionResponse(question: Question): Record<string, unknown> {
  return {
    id: question.id,
    text: question.text,
    // Go appended into a nil slice, so a question without choices marshals as
    // `"choices": null`. The mobile clients always have choices.
    choices:
      question.choices.length === 0
        ? null
        : question.choices.map((choice) => ({ id: choice.id, text: choice.text })),
    category: question.category,
  };
}

/**
 * model.MyQuestion (GET /question/getLastQuestion, /question/{id}).
 *
 * The Mongo aggregation computed `createdByName` and `createdByProfileImage` by
 * joining the creator and `choice`, `reaction`, `isFollowing` by joining the
 * caller's rows; here both are passed in. Profile image visibility follows
 * pkg/util/database.go `ProfileImage`: the owner always sees it, everybody else
 * only when it was flagged safe.
 */
export function myQuestionResponse(
  env: Env,
  question: Question,
  creator: User | null,
  callerId: string,
  state: CallerQuestionState,
): Record<string, unknown> {
  const createdByName = creator?.name ?? "";
  const createdByProfileImage = creator === null ? "" : visibleProfileImage(creator, callerId, env);
  return {
    id: question.id,
    text: question.text,
    category: question.category,
    ...(question.createdAt === undefined ? {} : { createdAt: question.createdAt }),
    choices: question.choices.map((choice) => ({ id: choice.id, text: choice.text, votes: choice.votes })),
    votes: question.votes,
    likes: question.likes,
    dislikes: question.dislikes,
    skips: question.skips,
    comments: question.comments,
    createdBy: question.createdBy,
    ...(createdByName.length === 0 ? {} : { createdByName }),
    ...(createdByProfileImage.length === 0 ? {} : { createdByProfileImage }),
    ...(state.choice === undefined ? {} : { choice: state.choice }),
    ...(state.reaction === undefined ? {} : { reaction: state.reaction }),
    isFollowing: state.isFollowing,
  };
}

/** The caller's database; 404 when the tenant was never provisioned. */
async function ownDatabase(env: Env, userId: string): Promise<string> {
  return tenantDatabaseOf(env, userId);
}

/**
 * The MyQuestion body of one question: the creator (a cross-tenant read: one
 * registry lookup and one query in the creator's database) plus the caller's own
 * state, which the caller may already have read.
 */
async function loadMyQuestion(
  env: Env,
  callerId: string,
  owned: OwnedQuestion,
  known?: CallerQuestionState,
): Promise<Record<string, unknown>> {
  const callerDatabaseId = await ownDatabase(env, callerId);
  const [creator, state] = await Promise.all([
    readUser(env, owned.question.createdBy),
    known ?? callerQuestionState(env, callerDatabaseId, callerId, owned.question.id),
  ]);
  return myQuestionResponse(env, owned.question, creator, callerId, state);
}

/**
 * GET /question/getLastQuestion — the question of the caller's newest vote.
 *
 * The Go repository read the newest vote row and then ran the MyQuestion
 * aggregation for its question, answering `null` when the caller had not voted
 * yet *or* had only skipped the question (the aggregation answers a row without
 * a `choice` as null). A question that no longer exists was an error (500).
 */
async function getLastQuestion(ctx: Ctx): Promise<Response> {
  const databaseId = await ownDatabase(ctx.env, ctx.userId);
  const vote = await latestVote(ctx.env, databaseId, ctx.userId);
  if (vote === null || vote.question.length === 0) {
    return json(null);
  }
  const owned = await findQuestion(ctx.env, vote.question);
  if (owned === null) {
    // pkg/service/question.go: a repository error became
    // 500 INTERNAL_SERVER_ERROR "Error retrieving question".
    throw new ApiError(500, "Error retrieving question");
  }
  if ((vote.choice ?? "").length === 0) {
    // The vote was a skip: the Go aggregation answered nil, the handler `null`.
    return json(null);
  }
  return json(await loadMyQuestion(ctx.env, ctx.userId, owned));
}

/**
 * GET /question/getNextQuestion — the next question to answer.
 *
 * Go `QuestionService.GetNextQuestion`:
 * 1. a user holding the "kurtlu" (vote-not-allowed) badge gets
 *    400 BADGE_NOT_SATISFIED with `{"mustNotHave": ["kurtlu"]}`;
 * 2. the Redis vote counter stopped the user after the daily limit — no Redis in
 *    a Worker, see the module comment;
 * 3. the user's onboarding categories and labels pick the question;
 * 4. no question left answers 404 NO_MORE_QUESTIONS.
 */
async function getNextQuestion(ctx: Ctx): Promise<Response> {
  const { env } = ctx;
  if (ctx.userId.length === 0) {
    throw new ApiError(401, "Unauthorized");
  }

  const databaseId = await ownDatabase(env, ctx.userId);
  if (await hasActiveBadge(env, databaseId, ctx.userId, BADGE_VOTE_NOT_ALLOWED)) {
    throw new ApiError(400, BADGE_ERROR_MESSAGE, {
      code: BADGE_NOT_SATISFIED,
      data: { mustNotHave: [BADGE_VOTE_NOT_ALLOWED] },
    });
  }

  const [filters, voted] = await Promise.all([
    questionFiltersOf(env, databaseId, ctx.userId),
    votedQuestionIds(env, databaseId, ctx.userId),
  ]);

  const question = await nextQuestionFor(env, filters.categories, filters.labels, voted);
  if (question === null) {
    throw new ApiError(404, "No more questions available in the selected categories.", {
      code: "NO_MORE_QUESTIONS",
    });
  }
  return json(nextQuestionResponse(question));
}

/**
 * GET /question/{questionId}/forVote — the question as the vote screen needs it.
 *
 * Go `GetQuestionForVote`: the plain question without any user state, 404
 * QUESTION_NOT_FOUND when it does not exist.
 */
async function getQuestionForVote(ctx: Ctx): Promise<Response> {
  const questionId = ctx.params.questionId ?? "";
  const owned = await findQuestion(ctx.env, questionId);
  if (owned === null) {
    throw new ApiError(404, "Question not found", { code: "QUESTION_NOT_FOUND" });
  }
  return json(nextQuestionResponse(owned.question));
}

/**
 * GET /question/{questionId} — the answered question with the caller's vote.
 *
 * Go `GetQuestion`: 403 NOT_VOTED when the caller has not answered the question
 * (the pigeonhole of the Go aggregation: a question without the caller's vote is
 * reported as "not voted"), 404 QUESTION_NOT_FOUND for everything else.
 */
async function getQuestion(ctx: Ctx): Promise<Response> {
  const questionId = ctx.params.questionId ?? "";
  const owned = await findQuestion(ctx.env, questionId);
  if (owned === null) {
    throw new ApiError(404, "Question not found", { code: "QUESTION_NOT_FOUND" });
  }
  const callerDatabaseId = await ownDatabase(ctx.env, ctx.userId);
  const state = await callerQuestionState(ctx.env, callerDatabaseId, ctx.userId, owned.question.id);
  if (state.choice === undefined) {
    throw new ApiError(403, "User has not voted for this question", { code: "NOT_VOTED" });
  }
  return json(await loadMyQuestion(ctx.env, ctx.userId, owned, state));
}

export function registerQuestions(router: Router): void {
  // Literal paths first in registration order; the router ranks literal
  // segments above `{param}` ones anyway (src/http.ts), so
  // GET /question/getLastQuestion never reaches GET /question/{questionId}.
  router.get("/question/getLastQuestion", getLastQuestion);
  router.get("/question/getNextQuestion", getNextQuestion);
  router.get("/question/{questionId}/forVote", getQuestionForVote);
  router.get("/question/{questionId}", getQuestion);
}
