/**
 * The vote vector of a user, ported from pkg/service/vector.go.
 *
 * Every answer is folded into a fixed-size vector: the question id picks the
 * slot (FNV-1a 64 bit modulo 1536) and the choice id becomes the value of that
 * slot (FNV-1a 32 bit mapped to -1..1). Vectorize caps a vector at 1536
 * dimensions (`.agents/docs/infrastructure.md`), so several questions share a
 * slot and overwrite each other: a similarity score is a ranking signal, not a
 * distance. The constants and the hash functions are kept identical to the Go
 * code so old and new vectors stay comparable; do not raise VECTOR_SIZE.
 *
 * The vectors live in the shared users index, not in a per-tenant namespace:
 * similarity compares every user of the product, which is what the Go
 * implementation did with the tenant namespace of a *shared* Mongo database.
 * `services.ts` has no namespace parameter for exactly that reason
 * (SHARED_NAMESPACE).
 *
 * The Go service updated the vector in a goroutine after the vote was stored.
 * A Worker has no background goroutine (`Ctx` carries no ExecutionContext), so
 * the update is awaited and its failure is logged instead of failing the vote —
 * the same net effect as the Go code, which only logged the error.
 */
import type { Env } from "../core.ts";
import { getVector, upsertVectors } from "../services.ts";

/** Dimensions of a vote vector: the Vectorize maximum, see pkg/service/vector.go. */
export const VECTOR_SIZE = 1536;

/** FNV-1a 64-bit offset basis and prime. */
const FNV64_OFFSET = 0xcbf29ce484222325n;
const FNV64_PRIME = 0x100000001b3n;
const UINT64_MASK = 0xffffffffffffffffn;
/** FNV-1a 32-bit offset basis and prime. */
const FNV32_OFFSET = 0x811c9dc5;
const FNV32_PRIME = 0x01000193;

/** One answer of a user: the question that picked the slot and the choice stored in it. */
export interface UserVoteAnswer {
  question: string;
  choice: string;
}

/** FNV-1a over the UTF-8 bytes of value, as Go's hash/fnv `New64a` computes it. */
export function fnv1a64(value: string): bigint {
  let hash = FNV64_OFFSET;
  for (const byte of new TextEncoder().encode(value)) {
    hash = ((hash ^ BigInt(byte)) * FNV64_PRIME) & UINT64_MASK;
  }
  return hash;
}

/** FNV-1a over the UTF-8 bytes of value, as Go's hash/fnv `New32a` computes it. */
export function fnv1a32(value: string): number {
  let hash = FNV32_OFFSET;
  for (const byte of new TextEncoder().encode(value)) {
    hash = Math.imul(hash ^ byte, FNV32_PRIME) >>> 0;
  }
  return hash >>> 0;
}

/** The vector slot of a question id (`hashToUint64(questionId) % vectorSize`). */
export function vectorSlot(questionId: string): number {
  return Number(fnv1a64(questionId) % BigInt(VECTOR_SIZE));
}

/**
 * The value a choice id stores in its slot, between -1 and 1
 * (`hashToFloat`: `float32(sum % 20001) / 10000 - 1`, in float32 arithmetic).
 */
export function answerValue(choiceId: string): number {
  const scaled = Math.fround(fnv1a32(choiceId) % 20001);
  return Math.fround(Math.fround(scaled / 10000) - 1);
}

/**
 * Fold one answer into values and answer the same array. An answer with an
 * empty choice is not folded: the Go `UpdateUserVector` was only called when a
 * choice was picked, and a skip must not overwrite the slot.
 */
export function foldAnswer(values: number[], questionId: string, choiceId: string): number[] {
  if (choiceId.length === 0) {
    return values;
  }
  const next = values.length === VECTOR_SIZE ? values : padVector(values);
  next[vectorSlot(questionId)] = answerValue(choiceId);
  return next;
}

/**
 * A whole vote vector from the user's votes (`BuildAndUpsertUserVector`). Votes
 * without a choice are skipped, later votes overwrite earlier ones in the same
 * slot, exactly like the Go loop.
 */
export function buildVector(votes: UserVoteAnswer[]): number[] {
  const values = new Array<number>(VECTOR_SIZE).fill(0);
  for (const vote of votes) {
    if (vote.choice.length === 0) {
      continue;
    }
    values[vectorSlot(vote.question)] = answerValue(vote.choice);
  }
  return values;
}

/** A zero vector, the starting point of a user without a stored vector. */
export function emptyVector(): number[] {
  return new Array<number>(VECTOR_SIZE).fill(0);
}

/** Always a full-length vector: a short stored vector is padded with zeros. */
function padVector(values: number[]): number[] {
  const padded = emptyVector();
  for (let index = 0; index < Math.min(values.length, VECTOR_SIZE); index += 1) {
    padded[index] = values[index] as number;
  }
  return padded;
}

/** The stored vote vector of a user, null when they never voted for a choice. */
export async function readUserVector(env: Env, userId: string): Promise<number[] | null> {
  const stored = await getVector(env, "users", [userId]);
  const values = stored.get(userId);
  return values === undefined ? null : padVector(values);
}

/** Write the vote vector of a user to the shared users index. */
export async function upsertUserVector(env: Env, userId: string, values: number[]): Promise<void> {
  await upsertVectors(env, "users", [{ id: userId, values: padVector(values), metadata: { userId } }]);
}

/**
 * pkg/service/vector.go `UpdateUserVector`: set one answer in the user's vector
 * and upsert it. A user without a vector starts from zeros.
 */
export async function updateUserVector(
  env: Env,
  userId: string,
  questionId: string,
  choiceId: string,
): Promise<void> {
  const stored = (await readUserVector(env, userId)) ?? emptyVector();
  await upsertUserVector(env, userId, foldAnswer(stored, questionId, choiceId));
}

/**
 * pkg/service/vector.go `BuildAndUpsertUserVector`: rebuild the whole vector of
 * a user from their votes and upsert it (a backfill, not on the vote path).
 */
export async function buildAndUpsertUserVector(
  env: Env,
  userId: string,
  votes: UserVoteAnswer[],
): Promise<void> {
  await upsertUserVector(env, userId, buildVector(votes));
}

/**
 * The vote-side wrapper used by the save-vote route: keep the vector current
 * but never fail the vote. The Go service ran this in a goroutine and logged
 * the error; a Worker logs and carries on (see the module comment).
 */
export async function updateUserVectorQuietly(
  env: Env,
  userId: string,
  questionId: string,
  choiceId: string,
): Promise<void> {
  if (choiceId.length === 0) {
    return;
  }
  try {
    await updateUserVector(env, userId, questionId, choiceId);
  } catch (error) {
    console.error(
      `user-vectors: user ${userId} question ${questionId}:`,
      error instanceof Error ? error.message : String(error),
    );
  }
}
