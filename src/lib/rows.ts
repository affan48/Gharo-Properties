/**
 * Converts Prisma results (camelCase, Decimal, Date, BigInt) into plain JSON-safe snake_case rows,
 * which the admin editors and content mappers consume. JSON columns are left untouched; only known
 * relation keys are converted recursively.
 */
const RELATIONS = new Set([
  "images", "parcels", "documents", "property", "project", "category", "location", "links", "column", "user", "role", "roles",
  "actor", "author", "assignee", "notes", "assignments", "by", "media", "references", "page", "sections", "creator", "section",
  "landProjects", "permissions", "permission", "_count",
]);
const DATE_ONLY = new Set(["listedOn", "availableFrom", "verifiedOn"]);

const toSnake = (k: string) => k.replace(/[A-Z]/g, (c) => "_" + c.toLowerCase());
export const toCamel = (k: string) => k.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());

function isDecimal(v: unknown): v is { toNumber(): number } {
  return !!v && typeof v === "object" && typeof (v as { toNumber?: unknown }).toNumber === "function" && typeof (v as { d?: unknown }).d !== "undefined";
}

function scalar(k: string, v: unknown): unknown {
  if (v instanceof Date) return DATE_ONLY.has(k) ? v.toISOString().slice(0, 10) : v.toISOString();
  if (typeof v === "bigint") return Number(v);
  if (isDecimal(v)) return v.toNumber();
  return v;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Row = Record<string, any>;

export function row<T extends object | null | undefined>(o: T): Row {
  if (!o) return o as unknown as Row;
  const out: Row = {};
  for (const [k, v] of Object.entries(o)) {
    if (RELATIONS.has(k) && v && typeof v === "object" && !(v instanceof Date) && !isDecimal(v)) out[toSnake(k)] = Array.isArray(v) ? v.map((x) => row(x)) : row(v);
    else out[toSnake(k)] = scalar(k, v);
  }
  return out;
}
export const rows = (list: object[]): Row[] => list.map((x) => row(x));

/** Top-level snake_case → camelCase for Prisma writes (values untouched). */
export function data<T = Row>(o: Row): T {
  const out: Row = {};
  for (const [k, v] of Object.entries(o)) if (v !== undefined) out[toCamel(k)] = v;
  return out as T;
}

/** "YYYY-MM-DD" (or empty) → Date for @db.Date columns. */
export const day = (s: string | null | undefined) => (s ? new Date(s.length === 10 ? s + "T00:00:00Z" : s) : null);
