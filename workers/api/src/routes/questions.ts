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
 * Questions live in the shared data database. The per-user fields of MyQuestion
 * (the caller's vote, reaction and follow) are three lookups by user id
 * (`callerQuestionState`).
 *
 * Differences to the Go API, all of them forced by the platform:
 * - the daily vote counter lived in Redis. D1 counts the user's vote rows of
 *   the last 24 hours instead (`data/votes.ts votesInLast24h`), which is the
 *   same number because every vote is a row.
 * - the Go handlers answered 500 for every repository error; a D1/Vectorize
 *   failure surfaces as 502 from `d1.ts`/`services.ts`. Everything the handlers
 *   decided themselves (400/403/404 and the error codes) is identical.
 * - rate limiting and Sentry have no Worker equivalent and are not replaced.
 */
import { ApiError, type Env } from "../core.ts";
import { json, type Ctx, type Router } from "../http.ts";
import type { Question, User } from "../rows.ts";
import { readUser } from "../data/users-read.ts";
import { visibleProfileImage } from "./users.ts";
import {
  callerQuestionState,
  findQuestion,
  hasActiveBadge,
  nextQuestionAcrossCategories,
  questionFiltersOf,
  type CallerQuestionState,
} from "../data/questions.ts";
import { BADGE_MODERATOR, BADGE_VOTE_NOT_ALLOWED } from "../data/badges.ts";
import { latestVote, votesInLast24h } from "../data/votes.ts";

/** model.BadgeVoteNotAllowed: the badge that stops a user from voting. */
export { BADGE_VOTE_NOT_ALLOWED };
/** model.ErrBadge's message, the body of the 400 the Go handler wrote. */
const BADGE_ERROR_MESSAGE = "badge error";
/** Error code of the Go `model.ErrCodeBadgeNotSatisfied`. */
const BADGE_NOT_SATISFIED = "BADGE_NOT_SATISFIED";
/** `QuestionService.GetNextQuestion` stopped non-moderators at this count. */
export const DAILY_VOTE_GATE = 30;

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

/**
 * The MyQuestion body of one question: the creator plus the caller's own state,
 * which the caller may already have read.
 */
async function loadMyQuestion(
  env: Env,
  callerId: string,
  question: Question,
  known?: CallerQuestionState,
): Promise<Record<string, unknown>> {
  const [creator, state] = await Promise.all([
    readUser(env, question.createdBy),
    known ?? callerQuestionState(env, callerId, question.id),
  ]);
  return myQuestionResponse(env, question, creator, callerId, state);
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
  const vote = await latestVote(ctx.env, ctx.userId);
  if (vote === null || vote.question.length === 0) {
    return json(null);
  }
  const question = await findQuestion(ctx.env, vote.question);
  if (question === null) {
    // pkg/service/question.go: a repository error became
    // 500 INTERNAL_SERVER_ERROR "Error retrieving question".
    throw new ApiError(500, "Error retrieving question");
  }
  if ((vote.choice ?? "").length === 0) {
    // The vote was a skip: the Go aggregation answered nil, the handler `null`.
    return json(null);
  }
  return json(await loadMyQuestion(ctx.env, ctx.userId, question));
}

/**
 * GET /question/getNextQuestion — the next question to answer.
 *
 * Go `QuestionService.GetNextQuestion`:
 * 1. a user holding the "kurtlu" (vote-not-allowed) badge gets
 *    400 BADGE_NOT_SATISFIED with `{"mustNotHave": ["kurtlu"]}`;
 * 2. 30 votes in the last 24 hours stop a user who does not hold the
 *    "origamici" moderator badge, with the same 400;
 * 3. the user's onboarding categories are visited in random order and the
 *    labels filter the questions inside them;
 * 4. no question left answers 404 NO_MORE_QUESTIONS.
 */
async function getNextQuestion(ctx: Ctx): Promise<Response> {
  const { env } = ctx;
  if (ctx.userId.length === 0) {
    throw new ApiError(401, "Unauthorized");
  }

  if (await hasActiveBadge(env, ctx.userId, BADGE_VOTE_NOT_ALLOWED)) {
    throw new ApiError(400, BADGE_ERROR_MESSAGE, {
      code: BADGE_NOT_SATISFIED,
      data: { mustNotHave: [BADGE_VOTE_NOT_ALLOWED] },
    });
  }

  if (
    (await votesInLast24h(env, ctx.userId)) >= DAILY_VOTE_GATE &&
    !(await hasActiveBadge(env, ctx.userId, BADGE_MODERATOR))
  ) {
    throw new ApiError(400, BADGE_ERROR_MESSAGE, {
      code: BADGE_NOT_SATISFIED,
      data: { mustNotHave: [BADGE_VOTE_NOT_ALLOWED] },
    });
  }

  const filters = await questionFiltersOf(env, ctx.userId);
  const question = await nextQuestionAcrossCategories(env, ctx.userId, filters.categories, filters.labels);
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
  const question = await findQuestion(ctx.env, questionId);
  if (question === null) {
    throw new ApiError(404, "Question not found", { code: "QUESTION_NOT_FOUND" });
  }
  return json(nextQuestionResponse(question));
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
  const question = await findQuestion(ctx.env, questionId);
  if (question === null) {
    throw new ApiError(404, "Question not found", { code: "QUESTION_NOT_FOUND" });
  }
  const state = await callerQuestionState(ctx.env, ctx.userId, question.id);
  if (state.choice === undefined) {
    throw new ApiError(403, "User has not voted for this question", { code: "NOT_VOTED" });
  }
  return json(await loadMyQuestion(ctx.env, ctx.userId, question, state));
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
