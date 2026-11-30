/** Prisma client for CLI scripts (loads .env / .env.local like the app). */
import "dotenv/config";
import { config } from "dotenv";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../../src/generated/prisma/client";

config({ path: ".env.local", override: false });

export function cliPrisma() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set (copy .env.example to .env and fill it in).");
  const u = new URL(url);
  return new PrismaClient({
    adapter: new PrismaMariaDb({
      host: u.hostname,
      port: Number(u.port || 3306),
      user: decodeURIComponent(u.username),
      password: decodeURIComponent(u.password),
      database: decodeURIComponent(u.pathname.slice(1)),
      // all timestamps are stored in UTC, whatever the MySQL server time zone is
      initSql: "SET time_zone = '+00:00'",
      connectionLimit: 2,
    }),
  });
}
