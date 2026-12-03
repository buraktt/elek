/**
 * Votes: the vote row of a user, the counters it moves on the question, and the
 * vector that makes users comparable. Ported from pkg/data/vote.go and
 * pkg/service/vote.go.
 *
 * A vote belongs to the user who cast it, so the row lives in the voter's own
 * database (`votes`, unique on user_id + question_id) while the question and its
 * counters live in the creator's database. Saving a vote therefore writes twice,
 * in two databases, and there is no transaction across them (`d1.ts` speaks the
 * HTTP API, and D1 batches stay inside one database). The order is: row first,
 * counters second, so a failed counter update leaves a vote that counts nothing
 * rather than a counter for a vote nobody cast — the Go code ran both in one
 * Mongo transaction and cannot be reproduced exactly.
 *
 * The `votes.question_id` column references `questions (id)` in
 * migrations/d1/0001_tenant.sql. In a database-per-user world most of those
 * questions are in somebody else's database, so the reference can only hold for
 * a question the voter created. The tenant schema is not this module's to
 * change; flag it if D1 starts enforcing the constraint.
 */
import { ApiError, ksuid, nowMillis, type Env } from "../core.ts";
import { exec, fanout, queryAll, queryOne, type Row } from "../d1.ts";
import { jsonArray, str, voteFromRow, type Vote } from "../rows.ts";
import { adjustQuestionCounters, findQuestion } from "./questions.ts";
import { updateUserVectorQuietly } from "./user-vectors.ts";

/** The page size of GET /vote/getMyVotes and GET /vote/{choiceId}/voters (Go passed 10). */
export const VOTE_PAGE_SIZE = 10;

/** The vote row of one user for one question, from the user's database. */
export async function findVote(
  env: Env,
  databaseId: string,
  userId: string,
  questionId: string,
): Promise<Vote | null> {
  const row = await queryOne<Row>(
    env,
    databaseId,
    "SELECT id, user_id, question_id, choice_id, created_at FROM votes WHERE user_id = ? AND question_id = ? LIMIT 1",
    [userId, questionId],
  );
  return row === null ? null : voteFromRow(row);
}

/** The newest vote row of the user, skip or choice (pkg/data/question.go GetLastQuestion). */
export async function latestVote(env: Env, databaseId: string, userId: string): Promise<Vote | null> {
  const row = await queryOne<Row>(
    env,
    databaseId,
    "SELECT id, user_id, question_id, choice_id, created_at FROM votes " +
      "WHERE user_id = ? ORDER BY created_at DESC LIMIT 1",
    [userId],
  );
  return row === null ? null : voteFromRow(row);
}

/**
 * GET /vote/getMyVotes: the user's votes that carry a choice, newest first.
 *
 * `before` is a vote id (the clients send `votes.last.id`), compared against the
 * ksuid of the row like the Go `_id < before` filter. The handler ignored an
 * `after` parameter entirely and this port keeps that.
 *
 * Cost: one query in the caller's own database. The question texts are a
 * cross-tenant read (`data/questions.ts readQuestions`), one query per tenant.
 */
export async function votesOf(
  env: Env,
  databaseId: string,
  userId: string,
  before: string | null,
  limit = VOTE_PAGE_SIZE,
): Promise<Vote[]> {
  const pageSize = Math.max(1, Math.trunc(limit));
  const params: Array<string | number> = [userId];
  if (before !== null && before.length > 0) {
    params.push(before);
  }
  const rows = await queryAll<Row>(
    env,
    databaseId,
    "SELECT id, user_id, question_id, choice_id, created_at FROM votes " +
      "WHERE user_id = ? AND choice_id IS NOT NULL AND choice_id <> ''" +
      (before !== null && before.length > 0 ? " AND id < ?" : "") +
      ` ORDER BY created_at DESC LIMIT ${pageSize}`,
    params,
  );
  return rows.map(voteFromRow);
}

/** One voter of a choice: the vote row that put them there. */
export interface ChoiceVoter {
  voteId: string;
  userId: string;
  createdAt: number;
}

/**
 * GET /vote/{choiceId}/voters: who picked a choice.
 *
 * The vote rows are spread over the voters' databases, so this is a fan-out:
 * one query per tenant database, each returning at most the page size of rows
 * (a user has one vote per question, so one vote per choice). The merge, the
 * cursor filter and the ordering happen in the Worker — the Go aggregation
 * matched a single globally ordered collection.
 *
 * Cost: one query per tenant (registry cached) plus, in the route, one user read
 * per voter to fill in name, age and image.
 */
export async function votersOf(
  env: Env,
  choiceId: string,
  before: string | null,
  after: string | null,
  limit = VOTE_PAGE_SIZE,
): Promise<ChoiceVoter[]> {
  const pageSize = Math.max(1, Math.trunc(limit));
  const rows = await fanout<Row>(env, (databaseId) =>
    queryAll<Row>(
      env,
      databaseId,
      "SELECT id, user_id, created_at FROM votes WHERE choice_id = ? ORDER BY created_at DESC LIMIT " +
        String(pageSize),
      [choiceId],
    ),
  );

  const voters: ChoiceVoter[] = [];
  for (const row of rows) {
    const voteId = str(row.id);
    // The same cursor semantics as the Go pipeline: `after` walks forwards and
    // wins over `before` (the handler cleared `before` before calling).
    if (after !== null && after.length > 0 && !(voteId > after)) {
      continue;
    }
    if (before !== null && before.length > 0 && !(voteId < before)) {
      continue;
    }
    voters.push({ voteId, userId: str(row.user_id), createdAt: Number(row.created_at ?? 0) });
  }

  const ascending = after !== null && after.length > 0;
  voters.sort((left, right) => {
    const byTime = ascending ? left.createdAt - right.createdAt : right.createdAt - left.createdAt;
    if (byTime !== 0) {
      return byTime;
    }
    return ascending ? left.voteId.localeCompare(right.voteId) : right.voteId.localeCompare(left.voteId);
  });
  return voters.slice(0, pageSize);
}

/** The answers of one user, for the pairwise similarity of GET /user/{id}/similarity. */
export interface VoteChoice {
  question: string;
  choice: string;
}

/**
 * The votes of a user that carry a choice (`pkg/data/vote.go GetSimilarity`
 * matched `choice != ""`), read from the user's own database.
 */
export async function choicesOf(env: Env, databaseId: string, userId: string): Promise<VoteChoice[]> {
  const rows = await queryAll<Row>(
    env,
    databaseId,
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
 * The two business rules of the Go repository:
 * - a vote that already has a choice cannot be turned into a skip
 *   (`user cannot skip a question after voting for a choice`, a 500 in the Go
 *   handler);
 * - voting the same choice twice, or skipping twice, is a no-op.
 *
 * Then the question counters move in the creator's database, following the Go
 * `$inc` branches: a changed choice swaps one choice counter, an existing skip
 * becomes a vote, a first answer counts a vote or a skip.
 */
export async function saveVote(
  env: Env,
  voterDatabaseId: string,
  userId: string,
  questionId: string,
  choiceId: string,
): Promise<SaveVoteResult> {
  const previous = await findVote(env, voterDatabaseId, userId, questionId);
  const previousChoice = previous?.choice ?? "";

  if (previous !== null && previousChoice.length > 0 && choiceId.length === 0) {
    // The Go repository returned this as a plain error, which the handler wrote
    // as a 500 with the message as the body.
    throw new ApiError(500, "user cannot skip a question after voting for a choice");
  }
  if (previous !== null && previousChoice === choiceId) {
    return { previous, created: false };
  }

  const created = previous === null;
  if (created) {
    await exec(
      env,
      voterDatabaseId,
      "INSERT INTO votes (id, user_id, question_id, choice_id, created_at) VALUES (?, ?, ?, ?, ?)",
      [ksuid(), userId, questionId, choiceId, nowMillis()],
    );
  } else if (previous !== null) {
    await exec(env, voterDatabaseId, "UPDATE votes SET choice_id = ? WHERE id = ?", [choiceId, previous.id]);
  }

  // The question lives in the creator's database; the counter update is a
  // second write there (see the module comment).
  const owned = await findQuestion(env, questionId);
  if (owned !== null) {
    await adjustQuestionCounters(env, owned.databaseId, questionId, voteDelta(previousChoice, choiceId, created));
    if (owned.question.category === "label" && choiceId.length > 0) {
      const selected = owned.question.choices.find((choice) => choice.id === choiceId);
      const label = selected?.label ?? "";
      if (label.length > 0) {
        await addUserLabel(env, voterDatabaseId, userId, label);
      }
    }
  }

  // The Go service also bumped Redis counters (daily vote limit), created the
  // "kurtlu" badge after the limit and appended a "vote" feed item in
  // goroutines. There is no Redis here and the vote-count gate has no
  // replacement, so those side effects are dropped; the feed and badge routes
  // own their own tables.
  await updateUserVectorQuietly(env, userId, questionId, choiceId);

  return { previous, created };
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
 * The label half of the Go SaveVote: a question in the "label" category stores
 * the label of the picked choice on the user (`$addToSet`), which widens the
 * labels of their next questions. Not a set in SQLite, so the JSON column is
 * read and rewritten when the label is new.
 *
 * The Go code also dropped the Redis filters cache afterwards; there is no cache
 * to invalidate here, the filters are read from the user row on every
 * getNextQuestion.
 */
export async function addUserLabel(
  env: Env,
  databaseId: string,
  userId: string,
  label: string,
): Promise<boolean> {
  const row = await queryOne<Row>(env, databaseId, "SELECT labels FROM users WHERE id = ? LIMIT 1", [userId]);
  if (row === null) {
    return false;
  }
  const labels = jsonArray(row.labels);
  if (labels.includes(label)) {
    return false;
  }
  await exec(env, databaseId, "UPDATE users SET labels = ? WHERE id = ?", [JSON.stringify([...labels, label]), userId]);
  return true;
}
