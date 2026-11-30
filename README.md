# Gharo Properties — Immersive Website + Admin CMS

*Beyond Land. Towards Opportunity.*

A cinematic, Gharo-centred real estate site for the Karachi – Port Qasim – Dhabeji – Gharo – Thatta corridor in southern Sindh. It uses **real open geodata** and includes a full **admin CMS** at `/admin`, backed by **MySQL / MariaDB** so it runs on standard **cPanel** hosting.

## Stack

- **Frontend:** Next.js 16 (App Router), TypeScript, Tailwind CSS v4, Three.js, React Three Fiber and Drei, GSAP and ScrollTrigger, Lenis, Motion, MapLibre GL JS 6.
- **Backend:** MySQL 8.0+ / MariaDB 10.6+ through Prisma 7 (pure-JavaScript MariaDB driver adapter — no native engine binary), Zod validation.
- **Auth:** custom — Argon2id password hashing (WebAssembly), database-backed sessions in HTTP-only cookies, role-based permissions, CSRF protection and MySQL-backed rate limiting.
- **Media:** local filesystem storage (`UPLOAD_DIR`), streamed uploads (busboy), Sharp image optimisation.
- **Email:** optional SMTP through Nodemailer.

No external database service, auth provider or object storage is required.

## Documentation

| Document | For |
| --- | --- |
| [CPANEL-DEPLOYMENT.md](CPANEL-DEPLOYMENT.md) | Deployment package, cPanel setup, verification checklist, backups |
| [MYSQL-SETUP.md](MYSQL-SETUP.md) | Creating the database (cPanel or local) |
| [LOCAL-DEVELOPMENT.md](LOCAL-DEVELOPMENT.md) | Running the site and the tests on your own machine |
| [ADMIN-GUIDE.md](ADMIN-GUIDE.md) | Using the admin panel (roles, publishing, media, enquiries, users) |
| [DATABASE-SCHEMA.md](DATABASE-SCHEMA.md) | Every table and relationship |
| [database/README.md](database/README.md) | The phpMyAdmin import file `database/gharo-properties.sql` |
| [.env.example](.env.example) | Every environment variable |

## Quick start (local)

```bash
npm install                      # also runs `prisma generate` and copies the MapLibre worker
cp .env.example .env.local       # set DATABASE_URL, AUTH_SECRET, NEXT_PUBLIC_SITE_URL
npm run db:deploy                # create the tables (or import database/gharo-properties.sql)
npm run db:seed                  # load roles, permissions and all website content
npm run admin:create             # create your first Super Admin (prompts for a password)
npm run dev                      # http://localhost:3000 — admin at /admin
```

There is **no default administrator** and no default password. Without `DATABASE_URL` the public site still renders its built-in content (the same content that seeds the database), and `/admin` explains that no database is configured.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` / `build` / `start` | Next.js development server, production build, production server |
| `node server.js` | Production entry point for cPanel "Setup Node.js App" (Passenger) |
| `npm run db:deploy` | Apply migrations (`prisma migrate deploy`) — safe for production |
| `npm run db:migrate` | Create a new migration while developing (`prisma migrate dev`, needs a shadow DB) |
| `npm run db:seed` | Load default roles/permissions and website content (idempotent, never overwrites edits) |
| `npm run db:sql` | Regenerate `database/gharo-properties.sql` from the migrations + seed |
| `npm run admin:create` | Create or promote a Super Admin (interactive, hidden password input) |
| `npm run typecheck` / `lint` | TypeScript and ESLint |
| `npm run db:test` | Prisma CRUD / constraint / cascade test against the real database |
| `npm run test:integration` | End-to-end tests (auth, publishing, uploads, permissions, enquiries) against a production build |
| `node scripts/final-checks.mjs <url>` | Hero time-jump resilience, header stability, policy pages + Policy Manager |
| `node scripts/package-deploy.mjs` | Builds the clean cPanel ZIP in `deploy/` (with a secret scan) |

## Quality checks

```bash
npm run typecheck && npm run lint && npm run build
npm run db:test
npx tsx scripts/curve-test.ts                       # HeroTerrain traffic crash regression test
npx tsx --conditions=react-server scripts/sanitize-test.ts   # rich-text sanitiser
node scripts/authz-audit.mjs                        # every action/API route has a server-side permission check
npm run test:integration                            # starts its own server on :3300
npx next start -p 3200 &                            # then, one at a time:
node scripts/admin-test.mjs  http://localhost:3200  # admin security + every module renders
node scripts/smoke.mjs       http://localhost:3200  # every route, desktop + mobile
node scripts/responsive.mjs  http://localhost:3200  # 320–1024 px layouts
node scripts/flows.mjs       http://localhost:3200  # menu, filters, maps, connectivity, land explorer, enquiry form
node scripts/final-checks.mjs http://localhost:3200 # hero/header/policies
node scripts/perf.mjs        http://localhost:3200  # measured timings, transfer sizes, live canvases
```

The browser tests use `playwright-core` with a locally installed Chrome (set `CHROME_PATH` if Chrome is elsewhere). Signed-in tests read `TEST_ADMIN_EMAIL` / `TEST_ADMIN_PASSWORD` from the environment.

---

## Data — what's real and what's a placeholder

**Real, verifiable data** (credited on the site and at `/map#sources`):

- **Roads:** N-5 (OSM relation 3329631) and M-9 (relation 15747053). Corridor distances are shortest paths along the OSM N-5 geometry.
- **Locations, zones and railway stations:** OpenStreetMap feature coordinates. Each one stores its source and check date.
- **Dhabeji SEZ:** **1,530-acre project allocation**, CPEC priority project, groundbreaking 15 July 2023, development in progress. Sources: [SEZMC](https://sezmc.gos.pk/projects/dhabeji-sez/) and [CPEC Secretariat](https://cpec.gov.pk/project-details/54), checked 2026-11-28.
  - The Port Qasim access road, the N-5 interchange and the jetty are shown as **planned**.
  - No official boundary is published, so the marker is labelled *approximate (locality)*.
  - The area is labelled as a project allocation, never as the town's area.
- **Terrain:** AWS Terrain Tiles (SRTM, GMTED, ETOPO1). The hero uses real elevation at a gentle 1.6× vertical scale; the regional map uses 3.5×.
- **Imagery:** Sentinel-2 cloudless 2016 by EOX (CC BY 4.0, commercial use allowed). The hero landscape is the actual Gharo area at about 10 m per pixel.
- **Map tiles:** OpenFreeMap (OpenMapTiles), EOX and AWS terrain. None of them needs a key.

**Placeholders, clearly labelled:**
- Every listing (`is_demo`, shown with a "Demonstration" badge).
- The land-cutting layout (provenance: *illustrative*).
- Contact details (Admin → Global Settings → "placeholder" toggle).

The admin refuses to save an area figure without a source URL and scope, or a planned route/zone without an official source.

## Rendering decisions

- **Hero:** Three.js scene built from the real Sentinel-2 texture and DEM (N-5 ribbon with traffic, vegetation billboards, detailed turbines, late-afternoon sky). Admin can switch the hero to **video** or **image** mode.
- **Connectivity:** a regional intro followed by eight admin-editable chapters centred on Gharo; gold Gharo marker with rings and an information card; a screen-space label collision pass. Interactive mode eases out to a regional overview so the key locations are labelled. Mobile uses about 55% of the desktop scroll length.
- **Land cutting:** MapLibre (satellite imagery, terrain, pitch, `flyTo`) rather than a second WebGL engine. For plot-level sharpness, set `NEXT_PUBLIC_SATELLITE_TILES` to a **licensed** provider; never use unofficial Google or Bing tiles.
- **Performance:** heavy scenes are code-split and mount near the viewport, rendering pauses offscreen, pixel ratio adapts, 3D sections have image fallbacks.
- **Scrolling:** Lenis `lerp` 0.12, `wheelMultiplier` 1.15 (editable within validated limits).

## Regenerating geodata

```bash
npm run geo:fetch   # OSM/DEM/Sentinel-2 tiles into scripts/raw (git-ignored)
npm run geo:build   # heightmaps, textures, vegetation, roads/zones/corridor JSON
```

## Known notes

- `THREE.Clock` deprecation warnings come from React Three Fiber internals (three r187). They're harmless.
- The browser suites use SwiftShader software WebGL, which is far slower than a GPU. Run them one at a time.
- `package-lock.json` contains `@electric-sql/pglite`, but only as a transitive dependency of the **Prisma CLI's** own `prisma dev` tooling (`@prisma/dev`, a devDependency). The application never uses it and it is not part of the runtime.
