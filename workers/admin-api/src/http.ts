/** JSON response helpers shared by every handler. */

export interface JsonInit {
  status?: number;
  headers?: Record<string, string>;
}

export function jsonResponse(data: unknown, init: JsonInit = {}): Response {
  const headers = new Headers(init.headers);
  headers.set("content-type", "application/json; charset=utf-8");
  headers.set("cache-control", "no-store");
  return new Response(JSON.stringify(data), { status: init.status ?? 200, headers });
}

export function errorResponse(status: number, message: string, headers: Record<string, string> = {}): Response {
  return jsonResponse({ error: message }, { status, headers });
}

export function notFound(message: string): Response {
  return errorResponse(404, message);
}

/** Request bodies are JSON objects; anything else is rejected like the old routes did. */
export async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  let parsed: unknown;
  try {
    parsed = await request.json();
  } catch {
    throw new Error("Invalid JSON body");
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    return {};
  }
  return parsed as Record<string, unknown>;
}

export function stringValue(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

export function booleanValue(value: unknown): boolean | undefined {
  return typeof value === "boolean" ? value : undefined;
}

export function nonEmptyString(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

/** Coerce a JSON or query-string number, falling back when it is absent or not finite. */
export function intValue(value: unknown, fallback: number): number {
  const parsed =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim().length > 0
        ? Number(value)
        : Number.NaN;
  return Number.isFinite(parsed) ? Math.trunc(parsed) : fallback;
}

/** A plain object filter bag; the SPA sends `filters` as an object or omits it. */
export function filtersFrom(body: Record<string, unknown>): Record<string, unknown> {
  const filters = body.filters;
  if (filters === null || typeof filters !== "object" || Array.isArray(filters)) {
    return {};
  }
  return filters as Record<string, unknown>;
}

/**
 * `isActive` filters accept a boolean; `"all"` (and anything unusable) means
 * "do not filter", which is what the SPA sends for the default tab.
 */
export function booleanFilter(value: unknown): boolean | undefined {
  if (typeof value === "boolean") {
    return value;
  }
  if (value === "true") {
    return true;
  }
  if (value === "false") {
    return false;
  }
  return undefined;
}
