/**
 * Column to JSON conversions.
 *
 * migrations/d1/0001_tenant.sql stores booleans as INTEGER 0/1, timestamps as
 * unix milliseconds and arrays/maps as JSON text. The admin SPA still expects
 * the Mongo shapes: `isActive` booleans, `createdAt` ISO strings, arrays.
 */
import type { Row } from "./d1.ts";

export function readText(row: Row, column: string): string {
  const value = row[column];
  return typeof value === "string" ? value : value === null || value === undefined ? "" : String(value);
}

export function readNullableText(row: Row, column: string): string | null {
  const value = row[column];
  if (value === null || value === undefined) {
    return null;
  }
  return typeof value === "string" ? value : String(value);
}

export function readInt(row: Row, column: string, fallback = 0): number {
  const value = row[column];
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.trunc(value);
  }
  if (typeof value === "string" && value.trim().length > 0) {
    const parsed = Number.parseInt(value, 10);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
}

export function readNullableInt(row: Row, column: string): number | null {
  const value = row[column];
  if (value === null || value === undefined) {
    return null;
  }
  const parsed = readInt(row, column, Number.NaN);
  return Number.isFinite(parsed) ? parsed : null;
}

export function readBool(row: Row, column: string, fallback = false): boolean {
  const value = row[column];
  if (typeof value === "boolean") {
    return value;
  }
  if (typeof value === "number") {
    return value !== 0;
  }
  if (typeof value === "string") {
    return value === "1" || value.toLowerCase() === "true";
  }
  return fallback;
}

/** Unix milliseconds to the ISO string the old API returned for a Date. */
export function isoTimestamp(milliseconds: number | null): string | undefined {
  if (milliseconds === null || !Number.isFinite(milliseconds)) {
    return undefined;
  }
  const date = new Date(milliseconds);
  if (Number.isNaN(date.getTime())) {
    return undefined;
  }
  return date.toISOString();
}

export function readIso(row: Row, column: string): string | undefined {
  return isoTimestamp(readNullableInt(row, column));
}

export function readIsoOrNow(row: Row, column: string): string {
  return readIso(row, column) ?? new Date().toISOString();
}

/** ISO string (from the SPA) to unix milliseconds (column value). */
export function millisecondsFrom(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.trunc(value);
  }
  if (typeof value === "string" && value.trim().length > 0) {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? null : parsed;
  }
  return null;
}

/** JSON text column to array; invalid or non-array columns fall back. */
export function readJsonArray<T>(row: Row, column: string, fallback: T[] = []): T[] {
  const value = row[column];
  if (typeof value !== "string" || value.trim().length === 0) {
    if (Array.isArray(value)) {
      return value as T[];
    }
    return fallback;
  }
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? (parsed as T[]) : fallback;
  } catch {
    return fallback;
  }
}

export function toJsonText(value: unknown, fallback: string): string {
  if (value === undefined) {
    return fallback;
  }
  try {
    return JSON.stringify(value);
  } catch {
    return fallback;
  }
}

/** SQLite LIKE pattern for a case-insensitive "contains" search. */
export function likePattern(search: string): string {
  const escaped = search.replace(/[\\%_]/g, (character) => `\\${character}`);
  return `%${escaped}%`;
}
