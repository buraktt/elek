/**
 * Votes: the vote row of a user and the counters it moves on the question.
 * Ported from pkg/data/vote.go and pkg/service/vote.go.
 *
 * The question's and the choice's `votes` counters are what ranks the answers of
 * GET /user/similar (see data/similar-users.ts), so they must stay exact on a
 * first answer, a changed answer and a skip that becomes an answer.
 *
 * A vote row is unique on user_id + question_id and references `questions (id)`.
 * Saving a vote writes the row first and the question counters second, so a failed
 * counter update leaves a vote that counts nothing rather than a counter for a vote
 * nobody cast.
 */
import { ApiError, ksuid, nowMillis, type Env } from "../core.ts";
import { exec, queryAll, queryOne, type Param, type Row } from "../d1.ts";
import { jsonArray, str, voteFromRow, type Vote } from "../rows.ts";
import { adjustQuestionCounters, findQuestion, hasActiveBadge } from "./questions.ts";
import { BADGE_MODERATOR, BADGE_VOTE_NOT_ALLOWED, createBadge } from "./badges.ts";

/** The page size of GET /vote/getMyVotes and GET /vote/{choiceId}/voters (Go passed 10). */
export const VOTE_PAGE_SIZE = 10;

/** The rolling window of the Go Redis vote counter (`USER_VOTE_COUNT`). */
export const VOTE_WINDOW_MS = 24 * 60 * 60 * 1000;
/** pkg/model/constant.go `DailyVoteLimit`: past this many votes the badge is issued. */
export const DAILY_VOTE_LIMIT = 100;

/**
 * Votes the user cast in the last 24 hours. The Go service kept this number in
 * Redis to gate `getNextQuestion` and to hand out the "kurtlu" badge; the vote
 * rows carry the same timestamps, so one indexed count replaces the counter.
 */
export async function votesInLast24h(env: Env, userId: string, now = Date.now()): Promise<number> {
  const row = await queryOne<Row>(
    env,
    "SELECT COUNT(*) AS count FROM votes WHERE user_id = ? AND created_at > ?",
    [userId, now - VOTE_WINDOW_MS],
  );
  return Number(row?.count ?? 0);
}

/** The vote row of one user for one question. */
export async function findVote(env: Env, userId: string, questionId: string): Promise<Vote | null> {
  const row = await queryOne<Row>(
    env,
    "SELECT id, user_id, question_id, choice_id, created_at FROM votes WHERE user_id = ? AND question_id = ? LIMIT 1",
    [userId, questionId],
  );
  return row === null ? null : voteFromRow(row);
}

/** The newest vote row of the user, skip or choice (pkg/data/question.go GetLastQuestion). */
export async function latestVote(env: Env, userId: string): Promise<Vote | null> {
  const row = await queryOne<Row>(
    env,
    "SELECT id, user_id, question_id, choice_id, created_at FROM votes " + "WHERE user_id = ? ORDER BY created_at DESC LIMIT 1",
    [userId],
  );
  return row === null ? null : voteFromRow(row);
}

/**
 * GET /vote/getMyVotes: the user's votes that carry a choice, newest first.
 * `before` is a vote id compared like the Go `_id < before` filter.
 */
export async function votesOf(
  env: Env,
  userId: string,
  before: string | null,
  limit = VOTE_PAGE_SIZE,
): Promise<Vote[]> {
  const pageSize = Math.max(1, Math.trunc(limit));
  const params: Param[] = [userId];
  if (before !== null && before.length > 0) {
    params.push(before);
  }
  const rows = await queryAll<Row>(
    env,
    "SELECT id, user_id, question_id, choice_id, created_at FROM votes " +
      "WHERE user_id = ? AND choice_id IS NOT NULL AND choice_id <> ''" +
      (before !== null && before.length > 0 ? " AND id < ?" : "") +
      ` ORDER BY created_at DESC LIMIT ${pageSize}`,
    params,
  );
  return rows.map(voteFromRow);
}

/** One voter of a choice: the id of the vote row that put them there, and the voter. */
export interface ChoiceVoter {
  voteId: string;
  userId: string;
}

/**
 * GET /vote/{choiceId}/voters: who picked a choice, one page in vote-id order.
 * `after` walks forwards and wins over `before`, as in the Go pipeline.
 */
export async function votersOf(
  env: Env,
  choiceId: string,
  before: string | null,
  after: string | null,
  limit = VOTE_PAGE_SIZE,
): Promise<ChoiceVoter[]> {
  const pageSize = Math.max(1, Math.trunc(limit));
  const ascending = after !== null && after.length > 0;
  const cursor = ascending ? after : before;
  const params: Param[] = [choiceId];
  let sql = "SELECT id, user_id FROM votes WHERE choice_id = ?";
  if (cursor !== null && cursor.length > 0) {
    params.push(cursor);
    sql += ascending ? " AND id > ?" : " AND id < ?";
  }
  sql += ` ORDER BY id ${ascending ? "ASC" : "DESC"} LIMIT ${pageSize}`;
  const rows = await queryAll<Row>(env, sql, params);
  return rows.map((row) => ({ voteId: str(row.id), userId: str(row.user_id) }));
}

/**
 * The counters of model.UserProfile: how many questions the user answered and
 * how many they only skipped. The Go API kept `users.votes`/`users.skips` and
 * moved them on the first answer, which is the same number as the user's vote
 * rows with and without a choice.
 */
export interface UserVoteCounters {
  votes: number;
  skips: number;
}

export async function voteCountersOf(env: Env, userId: string): Promise<UserVoteCounters> {
  const row = await queryOne<Row>(
    env,
    "SELECT " +
      "COALESCE(SUM(CASE WHEN choice_id IS NOT NULL AND choice_id <> '' THEN 1 ELSE 0 END), 0) AS votes, " +
      "COALESCE(SUM(CASE WHEN choice_id IS NULL OR choice_id = '' THEN 1 ELSE 0 END), 0) AS skips " +
      "FROM votes WHERE user_id = ?",
    [userId],
  );
  return { votes: Number(row?.votes ?? 0), skips: Number(row?.skips ?? 0) };
}

/** The answers of one user, for the pairwise similarity of GET /user/{id}/similarity. */
export interface VoteChoice {
  question: string;
  choice: string;
}

/** The votes of a user that carry a choice (`pkg/data/vote.go GetSimilarity`). */
export async function choicesOf(env: Env, userId: string): Promise<VoteChoice[]> {
  const rows = await queryAll<Row>(
    env,
    "SELECT question_id, choice_id FROM votes WHERE user_id = ? AND choice_id IS NOT NULL AND choice_id <> ''",
    [userId],
  );
  return rows.map((row) => ({ question: str(row.question_id), choice: str(row.choice_id) }));
}

/** What saving a vote changed; the route only needs to know it is done. */
export interface SaveVoteResult {
  previous: Vote | null;
  created: boolean;
}

/**
 * pkg/data/vote.go `SaveVote` + the counter half of pkg/service/vote.go.
 *
 * - a vote that already has a choice cannot be turned into a skip
 *   (`user cannot skip a question after voting for a choice`, a 500);
 * - voting the same choice twice, or skipping twice, is a no-op.
 *
 * Then the question counters move following the Go `$inc` branches: a changed
 * choice swaps one choice counter, an existing skip becomes a vote, a first answer
 * counts a vote or a skip.
 */
export async function saveVote(
  env: Env,
  userId: string,
  questionId: string,
  choiceId: string,
): Promise<SaveVoteResult> {
  const previous = await findVote(env, userId, questionId);
  const previousChoice = previous?.choice ?? "";

  if (previous !== null && previousChoice.length > 0 && choiceId.length === 0) {
    throw new ApiError(500, "user cannot skip a question after voting for a choice");
  }
  if (previous !== null && previousChoice === choiceId) {
    return { previous, created: false };
  }

  const created = previous === null;
  if (created) {
    await exec(
      env,
      "INSERT INTO votes (id, user_id, question_id, choice_id, created_at) VALUES (?, ?, ?, ?, ?)",
      [ksuid(), userId, questionId, choiceId, nowMillis()],
    );
  } else if (previous !== null) {
    await exec(env, "UPDATE votes SET choice_id = ? WHERE id = ?", [choiceId, previous.id]);
  }

  const question = await findQuestion(env, questionId);
  if (question !== null) {
    await adjustQuestionCounters(env, questionId, voteDelta(previousChoice, choiceId, created));
    if (question.category === "label" && choiceId.length > 0) {
      const selected = question.choices.find((choice) => choice.id === choiceId);
      const label = selected?.label ?? "";
      if (label.length > 0) {
        await addUserLabel(env, userId, label);
      }
    }
  }

  await applyDailyVoteLimit(env, userId);

  return { previous, created };
}

/**
 * The badge half of pkg/service/vote.go `SaveVote`: past 100 votes in the
 * window, a user who does not hold the "origamici" moderator badge gets
 * "kurtlu" for 24 hours, which stops `getNextQuestion`. Best effort, like the
 * Go goroutine: a badge write must not fail the vote.
 */
async function applyDailyVoteLimit(env: Env, userId: string): Promise<void> {
  try {
    const count = await votesInLast24h(env, userId);
    if (count <= DAILY_VOTE_LIMIT || (await hasActiveBadge(env, userId, BADGE_MODERATOR))) {
      return;
    }
    await createBadge(env, {
      userId,
      badge: BADGE_VOTE_NOT_ALLOWED,
      expiresAtMillis: nowMillis() + VOTE_WINDOW_MS,
    });
  } catch (error) {
    console.error(
      `votes: daily limit for ${userId}:`,
      error instanceof Error ? error.message : String(error),
    );
  }
}

/**
 * The counter delta of one answer, as the Go `$inc` branches computed it:
 * a changed choice moves both choice counters, a skip that becomes an answer
 * moves one skip to a vote, a first answer counts one of the two.
 */
export function voteDelta(
  previousChoice: string,
  choiceId: string,
  created: boolean,
): {
  votes?: number;
  skips?: number;
  choiceVotes?: Array<{ choiceId: string; delta: number }>;
} {
  if (!created && previousChoice.length > 0 && previousChoice !== choiceId) {
    return {
      choiceVotes: [
        { choiceId: previousChoice, delta: -1 },
        { choiceId, delta: 1 },
      ],
    };
  }
  if (!created && previousChoice.length === 0) {
    return { votes: 1, skips: -1, choiceVotes: [{ choiceId, delta: 1 }] };
  }
  if (choiceId.length === 0) {
    return { skips: 1 };
  }
  return { votes: 1, choiceVotes: [{ choiceId, delta: 1 }] };
}

/**
 * The label half of the Go SaveVote: a question in the "label" category stores the
 * label of the picked choice on the user (`$addToSet`). Not a set in SQLite, so the
 * JSON column is read and rewritten when the label is new.
 */
export async function addUserLabel(env: Env, userId: string, label: string): Promise<boolean> {
  const row = await queryOne<Row>(env, "SELECT labels FROM users WHERE id = ? LIMIT 1", [userId]);
  if (row === null) {
    return false;
  }
  const labels = jsonArray(row.labels);
  if (labels.includes(label)) {
    return false;
  }
  await exec(env, "UPDATE users SET labels = ? WHERE id = ?", [JSON.stringify([...labels, label]), userId]);
  return true;
}
