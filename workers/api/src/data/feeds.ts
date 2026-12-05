/**
 * The activity feed, ported from pkg/data/feed.go.
 *
 * A feed item lists the entities it concerns in `entities` (a JSON array of ids).
 * A page is one query over `feed_items`: the items whose entities include one of
 * the wanted ids, paged by item id.
 */
import type { Env } from "../core.ts";
import { queryAll, queryOne, type Param, type Row } from "../d1.ts";
import { feedItemFromRow, type FeedItem } from "../rows.ts";

/** The page size of pkg/data/feed.go `GetFeed` (20 items). */
export const FEED_PAGE_SIZE = 20;

/** The columns of a feed item row. */
export const FEED_ITEM_COLUMNS = "id, type, entities, users, question, choice, comment, meta, created_at";

/**
 * Matches a feed item whose `entities` JSON array shares a value with the JSON
 * array bound as the first parameter.
 */
const ENTITY_MATCH =
  "EXISTS (SELECT 1 FROM json_each(?) AS wanted JOIN json_each(feed_items.entities) AS have ON have.value = wanted.value)";

function wantedOf(entities: string[]): string | null {
  const unique = [...new Set(entities.filter((entity) => entity.length > 0))];
  return unique.length === 0 ? null : JSON.stringify(unique);
}

/**
 * One page of the feed for the given entities.
 *
 * Items after `after` come oldest first (the Go `_id > after` poll); otherwise
 * `before` pages backwards, newest first.
 */
export async function feedFor(
  env: Env,
  entities: string[],
  before: string | null,
  after: string | null,
  limit = FEED_PAGE_SIZE,
): Promise<FeedItem[]> {
  const wanted = wantedOf(entities);
  if (wanted === null) {
    return [];
  }
  const pageSize = Math.max(1, Math.trunc(limit));
  const ascending = after !== null && after.length > 0;
  const cursor = ascending ? after : before;
  const params: Param[] = [wanted];
  let sql = `SELECT ${FEED_ITEM_COLUMNS} FROM feed_items WHERE ${ENTITY_MATCH}`;
  if (cursor !== null && cursor.length > 0) {
    params.push(cursor);
    sql += ascending ? " AND id > ?" : " AND id < ?";
  }
  sql += ` ORDER BY id ${ascending ? "ASC" : "DESC"} LIMIT ${pageSize}`;
  const rows = await queryAll<Row>(env, sql, params);
  return rows.map(feedItemFromRow);
}

/** How many feed items for the given entities came after a feed item id. */
export async function feedCountAfter(env: Env, entities: string[], after: string): Promise<number> {
  const wanted = wantedOf(entities);
  if (wanted === null) {
    return 0;
  }
  const row = await queryOne<Row>(
    env,
    `SELECT COUNT(*) AS count FROM feed_items WHERE ${ENTITY_MATCH} AND id > ?`,
    [wanted, after],
  );
  return row === null ? 0 : Number(row.count);
}
