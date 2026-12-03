/**
 * Vote routes, ported from cmd/api/handler/vote/*.go, pkg/service/vote.go and
 * pkg/data/vote.go.
 *
 * | method | path                      | answer                                 |
 * | ------ | ------------------------- | -------------------------------------- |
 * | POST   | /vote/saveVote            | 200, no body                           |
 * | GET    | /vote/getMyVotes          | []model.MyVote or `null`               |
 * | GET    | /vote/{choiceId}/voters   | []model.VoteWithVoter or `null`        |
 * | GET    | /user/{id}/similarity     | model.SimilarityResponse               |
 *
 * Storage: a vote row belongs to the voter (their own database, unique on
 * user_id + question_id), the counters it moves belong to the question (the
 * creator's database, see data/votes.ts saveVote) and the similarity vector of
 * the user lives in the shared Vectorize users index (data/user-vectors.ts).
 *
 * Deviations from the Go API, all documented where they happen:
 * - the Go service updated the user vector, the Redis vote counter and the feed
 *   in goroutines; a Worker has none, so the vector update is awaited with its
 *   error logged and the Redis/feed side effects are dropped (no Redis, and the
 *   feed table belongs to another route module);
 * - the Go handler ignored the `after` parameter of getMyVotes and this port
 *   keeps it: the id of the newest vote is not a usable cursor there, the
 *   clients send `after` and get the newest page again;
 * - GET /user/{id}/similarity read the path value "userId" while the route
 *   declares `{id}`, so the Go code always compared against the empty string and
 *   answered `{}`. This port uses the id from the path. The percentage itself is
 *   the Go `pkg/data/vote.go GetSimilarity` ratio (the same number the profile
 *   route puts in `similarity`, see routes/users.ts), not a Vectorize score: the
 *   users index ranks candidates for /user/similar, it is not this percentage.
 * - rate limiting and Sentry have no Worker equivalent and are not replaced.
 */
import { ApiError } from "../core.ts";
import { tenantDatabaseOf } from "../d1.ts";
import { json, type Ctx, type Router } from "../http.ts";
import { ageFromBirthdate } from "../rows.ts";
import { readUsers } from "../data/users-read.ts";
import { similarityPercentage, visibleProfileImage } from "./users.ts";
import { choicesOf, saveVote, votesOf, votersOf, type VoteChoice } from "../data/votes.ts";
import { readQuestions } from "../data/questions.ts";
import { requestBody } from "./auth.ts";

/** model.SaveVoteRequest. */
interface SaveVoteBody {
  questionId?: unknown;
  choiceId?: unknown;
}

/** model.MyVote as the Go aggregation projected it. */
export function myVoteResponse(
  vote: { id: string; question: string; choice?: string; createdAt?: string },
  questionText: string,
  choiceText: string,
): Record<string, unknown> {
  return {
    id: vote.id,
    questionId: vote.question,
    ...(vote.choice === undefined ? {} : { choiceId: vote.choice }),
    ...(vote.createdAt === undefined ? {} : { createdAt: vote.createdAt }),
    ...(questionText.length === 0 ? {} : { question: questionText }),
    ...(choiceText.length === 0 ? {} : { choice: choiceText }),
  };
}

/**
 * The text of the choice a vote picked, "" when the question (or the choice) is
 * not readable. The Go aggregation projected it with
 * `$arrayElemAt` + `$indexOfArray` over the joined question.
 */
export function choiceTextOf(questionChoices: Array<{ id: string; text: string }>, choiceId: string): string {
  const choice = questionChoices.find((candidate) => candidate.id === choiceId);
  return choice?.text ?? "";
}

/**
 * model.VoteWithVoter: the voter's public projection. The Go aggregation
 * projected `user._id`, name, the profile image and the age computed from the
 * birthdate; the image is the pkg/util/database.go `ProfileImage` rule (own image
 * always, somebody else's only when it was flagged safe).
 */
async function votersResponse(ctx: Ctx, voters: Array<{ userId: string }>): Promise<Array<Record<string, unknown>>> {
  const users = await readUsers(
    ctx.env,
    voters.map((voter) => voter.userId),
  );
  const response: Array<Record<string, unknown>> = [];
  for (const voter of voters) {
    const user = users.get(voter.userId);
    if (user === undefined) {
      continue;
    }
    response.push({
      id: user.id,
      name: user.name,
      profileImage: visibleProfileImage(user, ctx.userId, ctx.env),
      age: ageFromBirthdate(user.birthdate),
    });
  }
  return response;
}

/**
 * POST /vote/saveVote {questionId, choiceId}
 *
 * Go `VoteHandler.SaveVote`: 400 INVALID_REQUEST_BODY for a broken body, 401
 * without a session, 500 with the error message for everything the repository
 * refused (including "user cannot skip a question after voting for a choice"),
 * 200 without a body on success.
 */
async function saveVoteRoute(ctx: Ctx): Promise<Response> {
  const body = await requestBody<SaveVoteBody>(ctx);
  const questionId = typeof body.questionId === "string" ? body.questionId : "";
  const choiceId = typeof body.choiceId === "string" ? body.choiceId : "";

  if (ctx.userId.length === 0) {
    throw new ApiError(401, "Unauthorized");
  }

  // A vote always lives in the caller's own database.
  const databaseId = await tenantDatabaseOf(ctx.env, ctx.userId);
  await saveVote(ctx.env, databaseId, ctx.userId, questionId, choiceId);
  // The Go handler wrote the status only: 200 with an empty body.
  return new Response(null, { status: 200 });
}

/**
 * GET /vote/getMyVotes — the caller's answered questions, newest first.
 *
 * Go `VoteHandler.GetMyVotes`: page size 10, `before` is a vote id, `after` is
 * ignored. The question text and the choice text came from a `$lookup` inside
 * one database; here they are a cross-tenant read of at most 10 questions
 * (one query per tenant, see data/questions.ts readQuestions).
 *
 * The Go aggregation's `$unwind` was an inner join, so a vote whose question no
 * longer existed disappeared from the list. This port keeps such a vote without
 * the `question` and `choice` text: "the question is gone" and "the tenant
 * database did not answer" are the same answer from a fan-out (`fanout` swallows
 * a failing tenant), and dropping the vote on an unreadable tenant would hide
 * data the user did vote for.
 */
async function getMyVotes(ctx: Ctx): Promise<Response> {
  if (ctx.userId.length === 0) {
    throw new ApiError(401, "Unauthorized");
  }
  const databaseId = await tenantDatabaseOf(ctx.env, ctx.userId);
  const votes = await votesOf(ctx.env, databaseId, ctx.userId, ctx.query.get("before"));
  if (votes.length === 0) {
    // Go marshalled a nil slice as `null`.
    return json(null);
  }

  const questions = await readQuestions(
    ctx.env,
    votes.map((vote) => vote.question),
  );
  const response: Array<Record<string, unknown>> = [];
  for (const vote of votes) {
    const question = questions.get(vote.question);
    const choiceText = question === undefined ? "" : choiceTextOf(question.choices, vote.choice ?? "");
    response.push(myVoteResponse(vote, question?.text ?? "", choiceText));
  }
  return json(response);
}

/**
 * GET /vote/{choiceId}/voters — who picked a choice.
 *
 * Go `VoteHandler.GetVoters`: 400 INVALID_REQUEST_PARAM for an empty choiceId,
 * `after` wins over `before`, page size 10, 500 with the message on error. The
 * vote rows are spread over the voters' databases (data/votes.ts votersOf is a
 * fan-out) and each voter is then read from their own database.
 */
async function getVoters(ctx: Ctx): Promise<Response> {
  const choiceId = ctx.params.choiceId ?? "";
  if (choiceId.length === 0) {
    throw new ApiError(400, "Invalid choiceId", { code: "INVALID_REQUEST_PARAM" });
  }

  let before = ctx.query.get("before");
  const after = ctx.query.get("after");
  if (after !== null && after.length > 0) {
    before = null;
  }

  const voters = await votersOf(ctx.env, choiceId, before, after);
  if (voters.length === 0) {
    return json(null);
  }
  return json(await votersResponse(ctx, voters));
}

/**
 * GET /user/{id}/similarity — model.SimilarityResponse.
 *
 * Go `VoteService.GetSimilarity` over `pkg/data/vote.go GetSimilarity`: the share
 * of the questions both users answered that they answered the same way, in
 * percent. Two choices reads, one in each user's database — the same pair of
 * reads the profile route does for its `similarity` field (routes/users.ts
 * `similarityPercentage`), so the two endpoints answer the same number. The Go
 * service cached the result in Redis for an hour; a Worker has no Redis, so every
 * request reads both databases.
 *
 * `similarity` is `omitempty` in the Go model, so 0 answers `{}`. That `{}` is
 * also all the Go endpoint ever answered: its handler read the path value
 * "userId" while the route declares `{id}`, so it compared against the empty
 * string. This port uses the id from the path.
 */
async function similarity(ctx: Ctx): Promise<Response> {
  const otherId = ctx.params.id ?? "";
  const callerId = ctx.userId;
  if (callerId.length === 0) {
    throw new ApiError(401, "Unauthorized");
  }

  const [callerDatabaseId, otherDatabaseId] = await Promise.all([
    tenantDatabaseOf(ctx.env, callerId),
    // The target may not have a database; the Go aggregation then found no
    // votes for them, which is the same as an empty list.
    tenantDatabaseOf(ctx.env, otherId).catch(() => null),
  ]);

  const [mine, theirs]: [VoteChoice[], VoteChoice[]] = await Promise.all([
    choicesOf(ctx.env, callerDatabaseId, callerId),
    otherDatabaseId === null ? Promise.resolve<VoteChoice[]>([]) : choicesOf(ctx.env, otherDatabaseId, otherId),
  ]);

  const percentage = similarityPercentage(mine, theirs);
  return json(percentage === 0 ? {} : { similarity: percentage });
}

export function registerVotes(router: Router): void {
  router.post("/vote/saveVote", saveVoteRoute);
  router.get("/vote/getMyVotes", getMyVotes);
  router.get("/vote/{choiceId}/voters", getVoters);
  router.get("/user/{id}/similarity", similarity);
}
