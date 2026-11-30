/**
 * Builds database/gharo-properties.sql — a single file that can be imported with phpMyAdmin (cPanel)
 * into an EMPTY database the hosting account already owns:
 *   - full structure (tables, indexes, foreign keys) from prisma/migrations/* in order
 *   - the Prisma migration history (so later `prisma migrate deploy` runs only NEW migrations)
 *   - default roles + permissions and all existing website content (no users, no passwords)
 *
 * It contains no CREATE DATABASE / DROP DATABASE / USE statements and no database or user names.
 *   npm run db:sql
 */
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { seedStatements, sid } from "../prisma/seed-data";

const dir = "prisma/migrations";
const migrations = readdirSync(dir, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .sort();

const out: string[] = [];
const banner = [
  "-- =====================================================================",
  "-- Gharo Properties — MySQL / MariaDB database (structure + content)",
  `-- Generated ${new Date().toISOString()} by scripts/build-sql.ts — do not edit by hand.`,
  "--",
  "-- Import into an EMPTY database you created in cPanel (MySQL Databases),",
  "-- using phpMyAdmin → select the database → Import. Requires MySQL 8.0+ or MariaDB 10.6+.",
  "-- Contains no CREATE/DROP DATABASE, no USE, no user accounts and no passwords.",
  "-- After importing, create the first administrator with:  npm run admin:create",
  "-- =====================================================================",
  "",
  "SET NAMES utf8mb4;",
  "SET time_zone = '+00:00';",
  "",
];
out.push(...banner);

out.push("-- ---------------------------------------------------------------------", "-- Structure", "-- ---------------------------------------------------------------------", "");
for (const m of migrations) {
  const sql = readFileSync(path.join(dir, m, "migration.sql"), "utf8");
  if (/\b(CREATE|DROP)\s+DATABASE\b|^\s*USE\s/im.test(sql)) throw new Error(`${m} contains a database-level statement`);
  out.push(`-- migration ${m}`, sql.trim(), "");
}

out.push(
  "-- Prisma migration history (lets `prisma migrate deploy` apply only future migrations)",
  "CREATE TABLE IF NOT EXISTS `_prisma_migrations` (",
  "  `id` VARCHAR(36) NOT NULL,",
  "  `checksum` VARCHAR(64) NOT NULL,",
  "  `finished_at` DATETIME(3) NULL,",
  "  `migration_name` VARCHAR(255) NOT NULL,",
  "  `logs` TEXT NULL,",
  "  `rolled_back_at` DATETIME(3) NULL,",
  "  `started_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),",
  "  `applied_steps_count` INT UNSIGNED NOT NULL DEFAULT 0,",
  "  PRIMARY KEY (`id`)",
  ") DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;",
  ""
);
for (const m of migrations) {
  const checksum = createHash("sha256").update(readFileSync(path.join(dir, m, "migration.sql"))).digest("hex");
  out.push(
    `INSERT INTO \`_prisma_migrations\` (\`id\`, \`checksum\`, \`finished_at\`, \`migration_name\`, \`logs\`, \`rolled_back_at\`, \`started_at\`, \`applied_steps_count\`) VALUES ('${sid("migration:" + m)}', '${checksum}', CURRENT_TIMESTAMP(3), '${m}', NULL, NULL, CURRENT_TIMESTAMP(3), 1) ON DUPLICATE KEY UPDATE \`id\` = \`id\`;`
  );
}
out.push("");

out.push("-- ---------------------------------------------------------------------", "-- Default roles, permissions and website content", "-- ---------------------------------------------------------------------", "");
const seed = seedStatements();
// FK checks are disabled only for the data load (disabling them while adding constraints makes MariaDB record RESTRICT as NO ACTION).
out.push("SET FOREIGN_KEY_CHECKS = 0;", "SET UNIQUE_CHECKS = 0;", "", ...seed, "");
out.push("SET UNIQUE_CHECKS = 1;", "SET FOREIGN_KEY_CHECKS = 1;", "");

mkdirSync("database", { recursive: true });
const file = "database/gharo-properties.sql";
writeFileSync(file, out.join("\n"), "utf8");
const bytes = Buffer.byteLength(out.join("\n"));
console.log(`✓ ${file}: ${migrations.length} migration(s), ${seed.length} content statements, ${(bytes / 1024).toFixed(0)} KB`);
