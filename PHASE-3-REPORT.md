# Phase 3 development report — Supabase → MySQL/MariaDB (cPanel-compatible)

Date: 2026-11-28 · Scope: development and local testing only. **Nothing was deployed**, no domain configured, no production cPanel or credentials used.

## 1. Outcome

Supabase has been removed completely. The site, admin CMS, authentication, database and media storage now run on a stack that works on standard cPanel hosting:

| Concern | Before (Phase 2) | Now (Phase 3) |
| --- | --- | --- |
| Database | Supabase Postgres + RLS | **MySQL 8 / MariaDB 10.6+** via **Prisma 7** (pure-JS MariaDB driver adapter) |
| Auth | Supabase Auth | **Custom:** Argon2id, DB sessions (HTTP-only cookie), RBAC from `role_permissions`, CSRF, MySQL-backed rate limiting + lockout |
| Media | Supabase Storage (signed URLs) | **Local filesystem** (`UPLOAD_DIR`), streamed multipart uploads, secure `/media/…` route, private documents via authorised endpoint |
| Email | Resend / webhook | **SMTP via Nodemailer** (optional) |
| Validation | Zod | Zod (unchanged) |

Real database connectivity and CRUD were verified against a running MariaDB 10.11 server (see §8). No SQLite or embedded Postgres was substituted.

## 2. Completed tasks

- Prisma schema for all **36 required tables** + `login_attempts` (37), InnoDB/utf8mb4, 28 foreign keys; initial migration generated and applied.
- Idempotent seed (`prisma/seed-data.ts`) loading roles, permissions, the permission matrix and **all existing website content**; deterministic IDs; never overwrites admin edits; creates no users.
- `database/gharo-properties.sql` generator (`npm run db:sql`) — structure + migration history + defaults + content; no CREATE/DROP DATABASE, no `USE`, no names, no users. Verified by importing into a fresh database as a restricted user, with zero schema drift.
- Auth: sign-in (generic errors, timing-safe for unknown accounts), lockout after 5 failures, IP throttling, session rotation on login, idle (8 h) + absolute (7 d) expiry, revocation on password change / role change / deactivation, change-password page, password reset via SMTP **or** Super Admin one-time links (tokens stored as HMAC digests, single-use, 1 h).
- `npm run admin:create` — interactive with hidden, confirmed password input (env fallback for no-TTY); Argon2id; **no default admin**.
- Edge proxy (`src/proxy.ts`) redirects signed-out visitors; every page, Server Action and API route re-validates the session and permission server-side.
- Content layer rewritten for Prisma: cached loaders with tag invalidation (publish → live without rebuild); drafts read only for a verified staff session in Draft Mode.
- All admin Server Actions (pages, sections incl. transactional publish + revisions, settings, navigation, footer columns, services, SEO, redirects, properties, rentals, land projects/plots/import, locations, routes, zones, chapters, media, enquiries, users) migrated to Prisma.
- All 25+ admin pages migrated; dashboard shows **live COUNT queries**; Supabase setup notices removed; new *My account* page.
- Media: upload route (busboy streaming to disk with size caps, extension + MIME allow-list, magic-byte signature check, SVG sanitising, WebP master + 640/1280/1920 variants + thumbnail, folder routing), public serving with Range/ETag/nosniff/CSP, path-traversal protection, private document upload/download (authorised + audited), media reference tracking that blocks deleting in-use files.
- Enquiries: always stored in MySQL first; SMTP notification recorded as `sent` / `failed` / `not_configured`; assignment history; CSV export (formula-injection safe).
- Production entry `server.js` for cPanel Passenger; `.env.example`; full documentation set.
- Phase 2 open issues fixed: interactive connectivity mode now eases to a regional overview with the key locations labelled (flows test that failed in Phase 2 now passes); regional satellite grade toned down (highlight roll-off + cooler grade, no more cream wash).
- Bugs found and fixed during testing: Server Components calling a client-module helper (`statusTone`) made several admin list tables 500 — a Phase 2 bug invisible until the admin ran against a real database; NaN scroll progress could crash curve sampling in the hero/connectivity scenes; React 19 form reset cleared the email after a failed login.

## 3. Removed dependencies

`@supabase/supabase-js`, `@supabase/ssr`, `@electric-sql/pglite` (uninstalled). Also deleted: `src/lib/supabase/`, `supabase/` (migrations + seed), `src/app/auth/callback`, `src/components/admin/SetupNotice.tsx`, `scripts/generate-seed.ts`, `scripts/test-db.mjs` (PGlite), the signed-URL media routes, and Supabase `remotePatterns` in `next.config.ts`.

Repo-wide search: no Supabase references remain in source, config or docs, except tests that assert Supabase text is *absent*. `package-lock.json` still lists `@electric-sql/pglite` **only as a transitive dependency of the Prisma CLI's own `@prisma/dev` tooling** — not used by the application or its runtime.

## 4. New dependencies

Runtime: `@prisma/client`, `@prisma/adapter-mariadb`, `prisma` (CLI, needed on the server for `generate`/`migrate deploy`), `hash-wasm` (Argon2id, WebAssembly — no native build), `busboy`, `nodemailer`, `dotenv`, `tsx` (CLI scripts on the server). `sharp` moved from dev to runtime dependencies (used for uploads). Dev: `@types/busboy`, `@types/nodemailer`. `engines.node >= 20.19`.

## 5. Database schema

See [DATABASE-SCHEMA.md](DATABASE-SCHEMA.md). Groups: auth & administration (users, roles, permissions, user_roles, role_permissions, sessions, password_reset_tokens, login_attempts, audit_logs) · content (pages, page_sections with published + draft columns, section_revisions, site_settings, animation_settings, navigation_items, footer_columns, footer_links, services, seo_metadata, redirects) · listings (property_categories, properties, property_images, property_documents, rentals, rental_images, land_projects, land_parcels) · geography (map_locations, map_routes, map_zones, connectivity_chapters) · media (media_assets, media_references) · enquiries (enquiries, enquiry_notes, enquiry_assignments).

## 6. Authentication implementation

`src/lib/auth/` — `password-core.ts` (Argon2id: 19 MiB, t=2, p=1; policy ≥12 chars), `session.ts` (32-byte random token in `gp_session` cookie: HttpOnly, SameSite=Lax, Secure on HTTPS; DB stores HMAC-SHA256(AUTH_SECRET, token); per-session CSRF secret; sliding idle expiry), `ratelimit.ts` (MySQL `login_attempts`, resets on success), `reset.ts` (one-time tokens). Server Actions are protected by Next.js' Origin check; fetch-based uploads send the per-session CSRF token. `AUTH_SECRET` must be ≥32 chars and is rejected if it is the `.env.example` placeholder.

## 7. Media implementation

`src/lib/media/` — `storage.ts` (UPLOAD_DIR resolution, strict path segments, public/private folder sets, streaming temp files, atomic rename), `multipart.ts` (busboy, single file, size cap enforced while streaming), `serve.ts` (Range, ETag, nosniff, sandbox CSP, attachment for private docs), `refs.ts` (media_references sync). Routes: `POST /api/admin/media/upload`, `GET /api/admin/media`, `POST /api/admin/documents`, `GET /api/admin/documents/[id]`, `GET /media/[...path]`. Folders: images, videos, properties, rentals, banners, logos, models, thumbnails (public); private-documents, survey-documents (private).

## 8. Actual test results (local MariaDB 10.11.20, production build, Chrome + SwiftShader)

| Check | Result |
| --- | --- |
| `npm run typecheck` | pass (0 errors) |
| `npm run lint` | pass (0 problems) |
| `npm run build` | pass (0 warnings) |
| `npm run db:test` (Prisma CRUD, DECIMAL/JSON round-trip, FK/unique errors, rollback, cascades, RBAC data) | **14/14** |
| `npm run test:integration` (end-to-end) | **66/66** |
| `scripts/admin-test.mjs` (anonymous security + every module and detail page renders, no 5xx/console errors) | **44/44** |
| `scripts/responsive.mjs` | **72/72** |
| `scripts/flows.mjs` | **25/25**, no page errors |
| `scripts/smoke.mjs` | all routes 200 (404 route 404); only the known THREE.Clock deprecation warning, SwiftShader GPU-stall warnings and the intentional 404 |
| phpMyAdmin SQL file import into a fresh DB as a restricted user | 38 tables, 28 FKs, content loaded, `migrate status` up to date, `migrate diff` empty |

Integration coverage includes every scenario from the brief: hero change → homepage (draft private, preview for staff only, draft-mode cookie alone reveals nothing, publish appears without rebuild, revision recorded); price change → detail page and listing; plot marked sold → land explorer data; media upload persists across a **server restart** (bytes identical) and DB sessions survive it; unauthorised users get 401/403/404 for private files (incl. traversal attempts and direct `/media/survey-documents/…`); enquiries stored in MySQL with notification status; CSRF-less upload rejected; PHP/JS/disguised files rejected; SVG sanitised; Enquiry Manager denied other modules; deactivation revokes sessions; lockout after 5 failures; reset links single-use and stored hashed.

**Run-to-run notes (honest):** one `flows` run hit a cold-start navigation timeout; another failed "menu closes after navigation" because a fixed 1.5 s wait was too short under software WebGL — the test now waits up to 6 s for the menu to hide (same assertion). One earlier run logged a single map-tile image decode error from the external tile server that did not recur. **No tests were skipped.** Not covered by an automated test: the click-through "delete media while in use is refused" UI path (the reference tracking it relies on is tested), and real SMTP delivery (no SMTP server was configured — the `not_configured` path is tested).

## 9. Setup and admin access

- Local: [LOCAL-DEVELOPMENT.md](LOCAL-DEVELOPMENT.md). cPanel: [MYSQL-SETUP.md](MYSQL-SETUP.md). Admin usage: [ADMIN-GUIDE.md](ADMIN-GUIDE.md).
- First admin: `npm run admin:create` on the server (no default account exists).
- The local development database used for testing (`.devdb/`, git-ignored) contains a local-only test Super Admin whose random password exists only in `.devdb/credentials.local`.

## 10. Blockers / not done

- **Not deployed and not tested on an actual cPanel server** (by instruction). Passenger startup (`server.js`) was verified locally with `node server.js`.
- **SMTP** not configured or tested against a real mail server.
- Placeholders remain as before: contact details, demonstration listings (`is_demo`), illustrative land layout.
- Shared-hosting memory may be too low for `npm run build`; the documented fallback is to build locally and upload `.next`.

## 11. cPanel requirements

MySQL 8.0+ or MariaDB 10.6+ · Node.js 20.19+ via *Setup Node.js App* (Passenger) · phpMyAdmin (for the SQL import) · Terminal/SSH recommended (for `npm ci`, `npm run build`, `npm run admin:create`, `npm run db:deploy`) · ~1.5 GB disk + uploads · ~2 GB RAM to build (or build locally) · a writable uploads folder outside `public_html` · optional cPanel mailbox for SMTP.

## 12. Main files added / changed

- **Database:** `prisma/schema.prisma`, `prisma/migrations/20261128142944_init/`, `prisma/seed.ts`, `prisma/seed-data.ts`, `prisma.config.ts`, `database/gharo-properties.sql`, `database/README.md`.
- **Core libs:** `src/lib/db.ts`, `src/lib/rows.ts`, `src/lib/mail.ts`, `src/lib/auth/*`, `src/lib/admin/{auth,api,audit,permissions,result,media}.ts`, `src/lib/media/*`, `src/lib/content/{index,pages,mappers}.ts`, `src/proxy.ts`.
- **Admin:** `src/app/admin/actions/*`, all `src/app/admin/(panel)/**` pages, `(auth)` pages, new `account` page; `src/components/admin/{AuthForms,OpsEditors,ListingEditors,MediaPicker,Shell,ui,upload,tone}`.
- **API/routes:** `src/app/api/admin/{media,media/upload,documents,documents/[id],enquiries/export}`, `src/app/api/enquiry`, `src/app/media/[...path]`.
- **Frontend fixes:** `src/components/connectivity/ConnectivityCanvas.tsx`, `src/components/three/{region,HeroTerrain}.tsx`, `src/components/contact/EnquiryForm.tsx`.
- **Scripts/config:** `scripts/{create-admin,build-sql,db-test}.ts`, `scripts/lib/db.ts`, `scripts/{integration-test,admin-test,flows,devdb}.mjs`, `server.js`, `next.config.ts`, `package.json`, `.env.example`, `.gitignore`.
- **Docs:** `README.md`, `MYSQL-SETUP.md`, `LOCAL-DEVELOPMENT.md`, `ADMIN-GUIDE.md`, `DATABASE-SCHEMA.md`, this report.
