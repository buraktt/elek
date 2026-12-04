/**
 * SQL text generation.
 *
 * The dump files are plain SQL so `wrangler d1 execute <db> --remote --file
 * <file>` applies them. Statements use `INSERT OR REPLACE`, explicit column
 * lists and single-quoted literals with the quote doubled; JSON columns arrive
 * here already stringified exactly once (see `normalize.jsonObjectText`/`jsonArrayText`).
 */

/** A SQL literal, not a placeholder: strings are quoted and their quotes doubled. */
export function sqlLiteral(value) {
  if (value === null || value === undefined) {
    return "NULL";
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      return "NULL";
    }
    return String(Math.trunc(value) === value ? Math.trunc(value) : value);
  }
  if (typeof value === "boolean") {
    return value ? "1" : "0";
  }
  if (value instanceof Date) {
    return String(value.getTime());
  }
  return `'${String(value).replace(/'/g, "''")}'`;
}

/** `INSERT OR REPLACE INTO <table> (<columns>) VALUES (<literals>);` */
export function insertStatement(table, row, options = {}) {
  const columns = Object.keys(row);
  if (columns.length === 0) {
    throw new Error(`insertStatement: empty row for ${table}`);
  }
  const values = columns.map((column) => sqlLiteral(row[column]));
  const verb = options.orReplace === false ? "INSERT" : "INSERT OR REPLACE";
  return `${verb} INTO ${table} (${columns.join(", ")}) VALUES (${values.join(", ")});`;
}

/** A `--` comment block. */
export function comment(lines) {
  return lines
    .flatMap((line) => String(line).split("\n"))
    .map((line) => (line.length === 0 ? "--" : `-- ${line}`))
    .join("\n");
}

/**
 * Split a SQL file into statements, respecting `--` line comments, `/* *\/`
 * block comments, single/double quotes and doubled quotes. Used to apply
 * `migrations/d1/0001_tenant.sql` through the D1 HTTP API batch endpoint.
 */
export function splitSqlStatements(sql) {
  const statements = [];
  let current = "";
  let quote = null;
  let lineComment = false;
  let blockComment = false;

  for (let index = 0; index < sql.length; index += 1) {
    const char = sql[index];
    const next = sql[index + 1];

    if (lineComment) {
      if (char === "\n") {
        lineComment = false;
        current += char;
      }
      continue;
    }
    if (blockComment) {
      if (char === "*" && next === "/") {
        blockComment = false;
        index += 1;
      }
      continue;
    }
    if (quote !== null) {
      current += char;
      if (char === quote) {
        if (next === quote) {
          current += next;
          index += 1;
        } else {
          quote = null;
        }
      }
      continue;
    }
    if (char === "-" && next === "-") {
      lineComment = true;
      index += 1;
      continue;
    }
    if (char === "/" && next === "*") {
      blockComment = true;
      index += 1;
      continue;
    }
    if (char === "'" || char === '"' || char === "`") {
      quote = char;
      current += char;
      continue;
    }
    if (char === ";") {
      const statement = current.trim();
      if (statement.length > 0) {
        statements.push(statement);
      }
      current = "";
      continue;
    }
    current += char;
  }

  const tail = current.trim();
  if (tail.length > 0) {
    statements.push(tail);
  }
  return statements;
}

/** Batch a list of statements without exceeding `size` entries. */
export function chunk(statements, size) {
  const chunks = [];
  for (let index = 0; index < statements.length; index += size) {
    chunks.push(statements.slice(index, index + size));
  }
  return chunks;
}
