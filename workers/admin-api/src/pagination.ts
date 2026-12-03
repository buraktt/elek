/**
 * Pagination and ordering helpers.
 *
 * Mongo sorted `/api/users`, `/api/questions`, `/api/categories`,
 * `/api/followings`, `/api/device-tokens` and `/api/refresh-tokens` by `_id`
 * descending; votes and identities by `createdAt` descending; chats by
 * `updatedAt` descending. `_id` is a ksuid, so descending id order is
 * descending creation order. Because rows come from many tenant databases they
 * are merged first and sorted/sliced here.
 */

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 1000;

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export function paginate<T>(items: T[], page: number, pageSize: number): Paginated<T> {
  const total = items.length;
  const totalPages = pageSize > 0 ? Math.ceil(total / pageSize) : 0;
  const start = (page - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    total,
    page,
    pageSize,
    totalPages,
  };
}

export function clampPage(page: number): number {
  return Number.isFinite(page) && page >= 1 ? Math.trunc(page) : 1;
}

export function clampPageSize(pageSize: number): number {
  if (!Number.isFinite(pageSize) || pageSize < 1) {
    return DEFAULT_PAGE_SIZE;
  }
  return Math.min(Math.trunc(pageSize), MAX_PAGE_SIZE);
}

/** Descending `_id` order with a stable tie-break, matching `sort({ _id: -1 })`. */
export function sortByIdDesc<T extends { _id: string }>(items: T[]): T[] {
  return [...items].sort((left, right) => {
    if (left._id === right._id) {
      return 0;
    }
    return left._id < right._id ? 1 : -1;
  });
}

/** Descending ISO timestamp order, tie-broken by `_id` descending. */
export function sortByIsoDesc<T extends { _id: string }>(
  items: T[],
  select: (item: T) => string | undefined,
): T[] {
  return [...items].sort((left, right) => {
    const leftValue = select(left) ?? "";
    const rightValue = select(right) ?? "";
    if (leftValue !== rightValue) {
      return leftValue < rightValue ? 1 : -1;
    }
    if (left._id === right._id) {
      return 0;
    }
    return left._id < right._id ? 1 : -1;
  });
}
