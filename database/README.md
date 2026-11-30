# `database/gharo-properties.sql`

A single SQL file for **phpMyAdmin** (or the `mysql` / `mariadb` command line) that sets up the complete database:

1. **Structure** — every table, index and foreign key (the Prisma migrations in `prisma/migrations/`, in order).
2. **Migration history** — a `_prisma_migrations` table recording those migrations, so `npm run db:deploy` later applies only *new* migrations.
3. **Default data** — the 4 roles, 17 permissions and the role → permission matrix.
4. **All existing website content** — pages and sections, settings, animation settings, navigation, services, SEO, property categories, map locations (including the verified Dhabeji SEZ facts), routes, zones, the eight connectivity chapters, listings (still flagged as demonstration) and the illustrative land-cutting project.

It deliberately contains **no** `CREATE DATABASE`, `DROP DATABASE` or `USE` statements, no database or user names, **no user accounts and no passwords**.

## Import with phpMyAdmin (cPanel)

1. Create an empty database and a user with ALL PRIVILEGES on it (cPanel → MySQL Databases).
2. phpMyAdmin → click the database → **Import** → choose this file → **Import**.
3. Create the first administrator on the server: `npm run admin:create`.

Requires MySQL 8.0+ or MariaDB 10.6+. File size is ~170 KB (well under phpMyAdmin's usual upload limit).

## Import from a terminal

```bash
mysql -u cpaneluser_app -p cpaneluser_gharo < database/gharo-properties.sql
```

## Re-running

Import into an **empty** database. If the tables already exist, the import stops at the first `CREATE TABLE` without changing anything. The content `INSERT`s are idempotent (`ON DUPLICATE KEY UPDATE id = id`), so they never overwrite rows edited in the admin; to (re)load content into an existing database use `npm run db:seed`.

## Upgrading an existing installation

`database/upgrades/<migration>.sql` contains each schema change released after the initial one, its migration-history record and the idempotent default content (for example the four policy pages). For a database installed from an earlier `gharo-properties.sql`:

1. Back up the database (phpMyAdmin → Export).
2. Check the migration isn't applied yet: `SELECT migration_name FROM _prisma_migrations;`
3. Import the upgrade file(s) in date order.

Terminal alternative: `npm run db:deploy && npm run db:seed`.

Current upgrades: `20261130191132_policy_pages.sql` — adds `pages.kind`, `footer_label`, `show_in_footer`, `footer_position` and the policy pages. Verified on a copy of the previous release's database: policy pages added, admin edits and enquiries preserved, no schema drift.

## Regenerating

This file is generated — don't edit it by hand:

```bash
npm run db:sql
```

It is rebuilt from `prisma/migrations/*/migration.sql` and `prisma/seed-data.ts` (the same source as `npm run db:seed`). Regenerate and commit it whenever a migration or the default content changes.

## Verified

Imported into a fresh MariaDB 10.11 database by a user with privileges on that database only (no `CREATE DATABASE` right): 38 tables, 28 foreign keys, content loaded, and `prisma migrate status` / `prisma migrate diff` report the schema as up to date with no drift.
