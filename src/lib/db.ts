import "server-only";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@/generated/prisma/client";

/**
 * Single shared Prisma client (MySQL / MariaDB via the pure-JS MariaDB driver adapter — no native
 * query engine binary, which suits cPanel/Passenger). Pool size is small by default for shared hosting.
 *
 * DATABASE_URL format: mysql://USER:PASSWORD@HOST:PORT/DATABASE
 * URL-encode special characters in the password (e.g. @ → %40, # → %23, / → %2F).
 */

export const isDatabaseConfigured = () => !!process.env.DATABASE_URL;

function adapterFromUrl(raw: string) {
  const u = new URL(raw);
  return new PrismaMariaDb({
    host: u.hostname,
    port: Number(u.port || 3306),
    user: decodeURIComponent(u.username),
    password: decodeURIComponent(u.password),
    database: decodeURIComponent(u.pathname.replace(/^\//, "")),
    // all timestamps are stored in UTC, whatever the MySQL server time zone is
    initSql: "SET time_zone = '+00:00'",
    connectionLimit: Number(process.env.DB_CONNECTION_LIMIT || 5),
    acquireTimeout: 15_000,
    connectTimeout: 10_000,
    allowPublicKeyRetrieval: u.searchParams.get("allowPublicKeyRetrieval") === "true",
    ssl: u.searchParams.get("ssl") === "true" ? { rejectUnauthorized: true } : undefined,
  });
}

const g = globalThis as unknown as { __gharoPrisma?: PrismaClient };

function create() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  return new PrismaClient({ adapter: adapterFromUrl(process.env.DATABASE_URL), log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"] });
}

/** Lazily created so builds without a database (e.g. CI type-checks) never connect. */
export function db(): PrismaClient {
  if (!g.__gharoPrisma) g.__gharoPrisma = create();
  return g.__gharoPrisma;
}

export type { PrismaClient };
export { Prisma } from "@/generated/prisma/client";
