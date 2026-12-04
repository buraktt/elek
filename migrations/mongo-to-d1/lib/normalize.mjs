/**
 * Value normalization shared by the live Mongo reader and the mongoexport
 * reader, plus the small coercion helpers the row mappers use.
 *
 * Everything the mappers see is plain JSON: BSON values from the driver and the
 * extended-JSON wrappers of `mongoexport` are converted here once. In
 * particular `$date` becomes a JavaScript Date, which `millis()` turns into the
 * unix-millisecond INTEGER the D1 schema expects.
 */
import { createHash } from "node:crypto";

/** BSON ObjectId/Long/Decimal128/Binary/UUID and extended-JSON wrappers. */
function normalizeBson(value) {
  const type = value._bsontype;
  if (type === "ObjectId") {
    return typeof value.toHexString === "function" ? value.toHexString() : String(value);
  }
  if (type === "Long" || type === "Int32" || type === "Double") {
    return Number(typeof value.toNumber === "function" ? value.toNumber() : value.valueOf());
  }
  if (type === "Decimal128") {
    return Number(value.toString());
  }
  if (type === "Binary" || type === "UUID") {
    if (type === "UUID") {
      return String(value);
    }
    return Buffer.from(value.buffer ?? value.value?.() ?? []).toString("base64");
  }
  return undefined;
}

function dateFromExtendedJson(value) {
  let millis = null;
  if (value instanceof Date) {
    millis = value.getTime();
  } else if (typeof value === "string") {
    millis = Date.parse(value);
  } else if (typeof value === "number") {
    millis = value;
  } else if (value !== null && typeof value === "object") {
    const inner = value.$numberLong ?? value.$numberInt ?? value.$numberDouble;
    if (inner !== undefined) {
      millis = Number(inner);
    }
  }
  return Number.isFinite(millis) ? new Date(millis) : null;
}

/**
 * Recursively turn a BSON/extended-JSON value into plain JSON. Arrays keep their
 * shape, objects keep their keys (the wrapper keys `$oid`, `$date`, … are
 * recognized only when they are the whole object).
 */
export function normalizeValue(value) {
  if (value === null || value === undefined) {
    return null;
  }
  if (value instanceof Date) {
    return Number.isFinite(value.getTime()) ? new Date(value.getTime()) : null;
  }
  if (Array.isArray(value)) {
    return value.map((item) => normalizeValue(item));
  }
  if (typeof value === "bigint") {
    return Number(value);
  }
  if (typeof value === "object") {
    if (typeof value._bsontype === "string") {
      const bson = normalizeBson(value);
      return bson === undefined ? null : bson;
    }
    if (Object.prototype.hasOwnProperty.call(value, "$oid")) {
      return String(value.$oid);
    }
    if (Object.prototype.hasOwnProperty.call(value, "$date")) {
      return dateFromExtendedJson(value.$date);
    }
    if (Object.prototype.hasOwnProperty.call(value, "$uuid")) {
      return String(value.$uuid);
    }
    if (Object.prototype.hasOwnProperty.call(value, "$numberLong")) {
      return Number(value.$numberLong);
    }
    if (Object.prototype.hasOwnProperty.call(value, "$numberInt")) {
      return Number(value.$numberInt);
    }
    if (Object.prototype.hasOwnProperty.call(value, "$numberDouble")) {
      return Number(value.$numberDouble);
    }
    if (Object.prototype.hasOwnProperty.call(value, "$binary")) {
      const binary = value.$binary;
      return typeof binary?.base64 === "string" ? binary.base64 : String(binary);
    }
    const plain = {};
    for (const [key, item] of Object.entries(value)) {
      plain[key] = normalizeValue(item);
    }
    return plain;
  }
  return value;
}

/** The `_id` of a document (or `id`) as a string. */
export function documentId(document) {
  const raw = document?._id ?? document?.id;
  if (raw === null || raw === undefined) {
    return "";
  }
  const normalized = normalizeValue(raw);
  return typeof normalized === "string" ? normalized : String(normalized);
}

/**
 * Unix milliseconds from a Date, a number or a date string.
 *
 * Mongo stores real dates, so the live reader always passes a Date. Dumps can
 * carry ISO strings, and hand-written JSON sometimes has unix seconds; a number
 * below 1e11 is treated as seconds.
 */
export function millis(value, fallback = null) {
  if (value === null || value === undefined || value === "") {
    return fallback;
  }
  if (value instanceof Date) {
    return Number.isFinite(value.getTime()) ? value.getTime() : fallback;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed.length === 0) {
      return fallback;
    }
    if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
      return millis(Number(trimmed), fallback);
    }
    const parsed = Date.parse(trimmed);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      return fallback;
    }
    if (value > 0 && value < 1e11) {
      return Math.round(value * 1000);
    }
    return Math.round(value);
  }
  return fallback;
}

/** An integer column (counters, 0/1 flags, unix ms). */
export function intValue(value, fallback = 0) {
  if (value === null || value === undefined || value === "") {
    return fallback;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.trunc(parsed) : fallback;
}

/** D1 stores booleans as 0/1. */
export function flag(value) {
  if (value === true || value === 1 || value === "1" || value === "true") {
    return 1;
  }
  return 0;
}

/** A TEXT NOT NULL column. */
export function text(value, fallback = "") {
  if (typeof value === "string") {
    return value;
  }
  if (value === null || value === undefined) {
    return fallback;
  }
  return String(value);
}

/** A nullable TEXT column: absent and empty both become NULL, like Mongo omitempty. */
export function nullableText(value) {
  const valueText = text(value, "");
  return valueText.length === 0 ? null : valueText;
}

/** An array of strings (users.categories, users.chats, feed entities, …). */
export function stringArray(value) {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .filter((item) => item !== null && item !== undefined)
    .map((item) => (typeof item === "string" ? item : String(normalizeValue(item))));
}

/** JSON text that must be an object (`identities.data`, `badges.meta`, `feed_items.meta`). */
export function jsonObjectText(value, fallback = "{}") {
  const normalized = normalizeValue(value);
  if (normalized !== null && typeof normalized === "object" && !Array.isArray(normalized)) {
    try {
      return JSON.stringify(normalized);
    } catch {
      return fallback;
    }
  }
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
        return JSON.stringify(parsed);
      }
    } catch {
      // fall through to the default
    }
  }
  return fallback;
}

/** JSON text that must be an array (`questions.choices`, ...). */
export function jsonArrayText(value, fallback = "[]") {
  const normalized = normalizeValue(value);
  if (Array.isArray(normalized)) {
    try {
      return JSON.stringify(normalized);
    } catch {
      return fallback;
    }
  }
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) {
        return JSON.stringify(parsed);
      }
    } catch {
      // fall through to the default
    }
  }
  return fallback;
}

export function sha256Hex(value) {
  return createHash("sha256").update(String(value), "utf8").digest("hex");
}

/** A stable UUID-shaped id derived from a name (used for placeholder registry ids). */
export function uuidFromName(name) {
  const hash = sha256Hex(name);
  return [
    hash.slice(0, 8),
    hash.slice(8, 12),
    `5${hash.slice(13, 16)}`,
    `8${hash.slice(17, 20)}`,
    hash.slice(20, 32),
  ].join("-");
}
