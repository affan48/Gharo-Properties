/**
 * `npx prisma db seed` — loads all existing website content into MySQL/MariaDB.
 * Idempotent: safe to run repeatedly; never overwrites rows edited in the admin.
 * Does NOT create any administrator (use `npm run admin:create`).
 */
import "dotenv/config";
import { config } from "dotenv";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";
import { seedStatements } from "./seed-data";

config({ path: ".env.local", override: false });

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set (see .env.example).");
const u = new URL(url);
const prisma = new PrismaClient({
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

async function main() {
const statements = seedStatements();
let n = 0;
try {
  await prisma.$transaction(async (tx) => {
    for (const s of statements) {
      await tx.$executeRawUnsafe(s);
      n++;
    }
  }, { timeout: 120_000 });
  console.log(`✓ Seeded ${n} statements (existing rows were left untouched).`);
} finally {
  await prisma.$disconnect();
}
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
