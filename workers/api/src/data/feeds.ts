/**
 * The home feed, ported from pkg/data/feed.go and pkg/service/feed.go.
 *
 * **There is no feed producer yet.** In the Go API the feed was written by the
 * async consumer (pkg/service/consumer.go) from events published by the comment,
 * following, vote and badge services: a `feed` document with `entities` (the ids
 * whose feed it belongs to — the author plus every follower) and `users` (the ids
 * whose public projection the item shows). The Worker has no queue and no event
 * pipeline, and the routes it does have (comments, followings, badges) do not
 * write feed items. `feed_items` is read here, so a migration of the Go
 * collection and any future producer write into the same table and the clients
 * keep their endpoint; nothing in this Worker fills it.
 *
 * Two consequences, both documented at the route:
 * - the Worker has no `entities` index to lean on: the Go query was
 *   `entities: {$in: [...]}` on one shared collection. Here a feed item lives in
 *   the database that produced it and the reader must look in *every* tenant
 *   database, asking once per entity id with a `LIKE` on the JSON column (SQLite
 *   cannot test JSON array containment without `json_each`, and the `D1 HTTP API`
 *   statements in this code base stay with plain SQL). Cost: tenants ×
 *   (1 + number of followings) queries per page;
 * - a feed item can match several of the caller's entities (a comment item lists
 *   the question and the author), so the rows are deduplicated by id before the
 *   page is cut.
 */
import { queryAll, fanout, type Row } from "../d1.ts";
import { feedItemFromRow, type FeedItem } from "../rows.ts";
import type { Env } from "../core.ts";

/** The page size of pkg/data/feed.go `List` (10 items). */
export const FEED_PAGE_SIZE = 10;

/** The columns of a feed item row. */
export const FEED_ITEM_COLUMNS = "id, type, entities, users, question, choice, comment, meta, created_at";

/**
 * Every feed item that lists one entity, from every tenant database.
 *
 * `%"<id>"%` matches a complete JSON string inside the `entities` array; ksuid ids
 * are 27 characters, so a substring match cannot be a different id. SQLite's LIKE
 * is case insensitive for ASCII, which would only matter for two ksuids that
 * differ in nothing but case — the alphabet and the length make that impossible
 * in practice, and a case sensitive GLOB is not worth losing the index scan.
 */
async function feedItemsOfEntity(env: Env, entity: string): Promise<FeedItem[]> {
  const rows = await fanout<Row>(env, (databaseId) =>
    queryAll<Row>(env, databaseId, `SELECT ${FEED_ITEM_COLUMNS} FROM feed_items WHERE entities LIKE ?`, [
      `%"${entity}"%`,
    ]),
  );
  return rows.map(feedItemFromRow);
}

/**
 * One page of the caller's feed: the newest items whose `entities` contain the
 * caller or somebody they follow.
 *
 * `before` walks backwards (newest first, the default), `after` forwards and wins
 * over `before`, like the Go handler. The Go pipeline filtered and sorted by
 * `_id`; the cursor is applied here, on the merged rows, so every match of every
 * entity is read before the page is cut (see the module comment).
 */
export async function feedFor(
  env: Env,
  entities: string[],
  before: string | null,
  after: string | null,
  limit = FEED_PAGE_SIZE,
): Promise<FeedItem[]> {
  const ascending = after !== null && after.length > 0;
  const cursor = ascending ? after : before;
  const wanted = [...new Set(entities.filter((entity) => entity.length > 0))];
  if (wanted.length === 0) {
    return [];
  }

  const collected = await Promise.all(wanted.map((entity) => feedItemsOfEntity(env, entity)));
  const items = new Map<string, FeedItem>();
  for (const item of collected.flat()) {
    if (item.id.length === 0) {
      // The Go pipeline also dropped documents with an empty `_id`.
      continue;
    }
    if (cursor !== null && cursor.length > 0) {
      if (ascending ? item.id <= cursor : item.id >= cursor) {
        continue;
      }
    }
    items.set(item.id, item);
  }

  const page = [...items.values()];
  page.sort((left, right) => (left.id < right.id ? (ascending ? -1 : 1) : left.id > right.id ? (ascending ? 1 : -1) : 0));
  return page.slice(0, Math.max(1, Math.trunc(limit)));
}

/**
 * pkg/data/feed.go `Count`: how many feed items are newer than `after`.
 *
 * Same fan-out as `feedFor`, deduplicated by id; only the ids are kept, so the
 * cost is the same set of queries with a narrower projection.
 */
export async function feedCountAfter(env: Env, entities: string[], after: string): Promise<number> {
  const wanted = [...new Set(entities.filter((entity) => entity.length > 0))];
  if (wanted.length === 0) {
    return 0;
  }
  const collected = await Promise.all(wanted.map((entity) => feedIdsOfEntity(env, entity)));
  const ids = new Set<string>();
  for (const id of collected.flat()) {
    if (id.length > 0 && id > after) {
      ids.add(id);
    }
  }
  return ids.size;
}

async function feedIdsOfEntity(env: Env, entity: string): Promise<string[]> {
  const rows = await fanout<Row>(env, (databaseId) =>
    queryAll<Row>(env, databaseId, "SELECT id FROM feed_items WHERE entities LIKE ?", [`%"${entity}"%`]),
  );
  return rows.map((row) => String(row.id ?? ""));
}
