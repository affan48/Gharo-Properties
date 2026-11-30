# MySQL / MariaDB setup and cPanel deployment

This guide takes the site from a fresh cPanel account to a running website with a working admin panel. Nothing here needs root access, `CREATE DATABASE` privileges in SQL, or any paid external service.

> This project has **not** been deployed by the developer. Follow these steps on your own hosting account; keep all passwords out of version control.

## Requirements

| Item | Minimum |
| --- | --- |
| Database | MySQL 8.0+ or MariaDB 10.6+ (InnoDB, utf8mb4) |
| Node.js | 20.19 or newer (choose 20, 22 or 24 in cPanel's Node.js selector) |
| cPanel features | **MySQL Databases**, **phpMyAdmin**, **Setup Node.js App** (Phusion Passenger), **Terminal** or SSH (recommended) |
| Disk | ~1.5 GB for the app and `node_modules`, plus space for uploads |
| Memory | Building needs ~2 GB RAM. If your plan can't build, run `npm run build` locally and upload the `.next` folder (see step 6) |
| Email (optional) | A cPanel mailbox for SMTP notifications |

## 1. Create the database and user (cPanel → MySQL Databases)

1. **Create New Database**, e.g. `gharo` → cPanel names it `cpaneluser_gharo`.
2. **Add New User**, e.g. `app` → `cpaneluser_app`, with a long generated password. Save the password in your password manager.
3. **Add User To Database** → select both → tick **ALL PRIVILEGES** → *Make Changes*.

The application only needs privileges **on this one database**. It never creates or drops databases.

## 2. Create the tables and load the content — pick ONE option

### Option A — phpMyAdmin import (no terminal needed)

1. Open **phpMyAdmin**, click your database (`cpaneluser_gharo`) in the left panel.
2. **Import** → choose `database/gharo-properties.sql` → *Import*.

This creates all tables, indexes and foreign keys, records the migration history, and loads the default roles, permissions and all existing website content. It creates **no user accounts**. Import it into an **empty** database; importing twice stops at the first `CREATE TABLE` without changing anything.

### Option B — Prisma migrations (terminal)

After uploading the code and setting `DATABASE_URL` (steps 3–5):

```bash
npm run db:deploy    # creates/updates tables (prisma migrate deploy)
npm run db:seed      # loads roles, permissions and content (safe to re-run; never overwrites edits)
```

Both options produce the same schema. Future schema updates are always applied with `npm run db:deploy` (it applies only migrations the database hasn't seen — including after an Option A import).

## 3. Upload the code

Upload the project **without** `node_modules`, `.next`, `.env*`, `.devdb/` and `storage/` — e.g. as a zip via File Manager, or with `git clone`. A typical location is `/home/cpaneluser/gharo-app` (outside `public_html`).

## 4. Create the uploads folder

Create a folder **outside** `public_html`, for example `/home/cpaneluser/gharo-uploads`. The app creates its sub-folders automatically:

```
gharo-uploads/
  images/ videos/ properties/ rentals/ banners/ logos/ models/ thumbnails/   → public, served at /media/…
  private-documents/ survey-documents/                                       → private, admin-only download
```

Private documents are never reachable through `/media/…`; they are streamed only to signed-in staff with the right permission.

## 5. Set up the Node.js application (cPanel → Setup Node.js App → Create Application)

| Field | Value |
| --- | --- |
| Node.js version | 20.19+ (22 recommended) |
| Application mode | Production |
| Application root | `gharo-app` |
| Application URL | your domain |
| Application startup file | `server.js` |

Add these **Environment variables** in the same screen (or put them in a `.env` file in the application root, permissions `600`):

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | `mysql://cpaneluser_app:URL_ENCODED_PASSWORD@localhost:3306/cpaneluser_gharo` |
| `AUTH_SECRET` | 32+ random characters (see below) |
| `NEXT_PUBLIC_SITE_URL` | `https://www.yourdomain.com` |
| `UPLOAD_DIR` | `/home/cpaneluser/gharo-uploads` |
| `MAX_IMAGE_UPLOAD_MB` / `MAX_VIDEO_UPLOAD_MB` | e.g. `10` / `100` |
| `DB_CONNECTION_LIMIT` | `5` (lower it if your host limits connections) |
| `NODE_ENV` | `production` |

**URL-encode the database password** inside `DATABASE_URL`: `@`→`%40`, `:`→`%3A`, `/`→`%2F`, `#`→`%23`, `?`→`%3F`, `%`→`%25`.

Generate `AUTH_SECRET` (in Terminal):

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

## 6. Install and build

In **Terminal**, enter the app's virtual environment (cPanel shows the exact `source …/activate` command at the top of the app page), then:

```bash
cd ~/gharo-app
npm ci                 # installs dependencies; also runs `prisma generate`
npm run build          # production build (needs ~2 GB RAM)
```

If the build runs out of memory on shared hosting, build on your own computer with the same Node major version (`npm ci && npm run build`) and upload the generated `.next` folder, then run only `npm ci` on the server.

Then **Restart** the app in *Setup Node.js App*.

## 7. Create the first administrator

```bash
npm run admin:create
```

It asks for email, name and password (typed twice, hidden). The password is hashed with Argon2id before it is stored. There is **no default admin account**. Sign in at `https://yourdomain.com/admin`.

Non-interactive alternative (e.g. if your terminal has no TTY): `ADMIN_EMAIL=… ADMIN_NAME=… ADMIN_PASSWORD=… npm run admin:create` — then clear your shell history.

## 8. Email (optional)

Create a mailbox (e.g. `no-reply@yourdomain.com`) in cPanel → Email Accounts, then set:

```
SMTP_HOST=mail.yourdomain.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=no-reply@yourdomain.com
SMTP_PASS=…
SMTP_FROM="Gharo Properties <no-reply@yourdomain.com>"
ENQUIRY_TO_EMAIL=sales@yourdomain.com
```

Without SMTP the site still works: every enquiry is saved and appears in **Admin → Enquiries** (status *Stored only*), and password resets are issued by a Super Admin as one-time links (Admin → Users & Roles → *Reset link*).

## 9. Updating the site later

```bash
cd ~/gharo-app
# upload/pull the new code, then:
npm ci
npm run db:deploy      # applies new migrations only (if any)
npm run build
# Restart the app in Setup Node.js App
```

Uploaded media lives in `UPLOAD_DIR`, outside the code folder, so updates never touch it.

## 10. Backups

- **Database:** cPanel → Backup → *Download a MySQL Database Backup*, or phpMyAdmin → Export (SQL).
- **Media:** download the `UPLOAD_DIR` folder (or include it in cPanel's home-directory backup).
- Both are needed for a full restore: database rows reference files by path.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Admin says "no database connection configured" | `DATABASE_URL` is not set for the app — add it and restart |
| Login page loads but sign-in fails with a server error | Wrong DB credentials (password not URL-encoded?), or `AUTH_SECRET` missing/short |
| `Access denied for user` | The user wasn't added to the database with ALL PRIVILEGES |
| Uploads fail | `UPLOAD_DIR` doesn't exist or isn't writable by your cPanel user |
| Old content after publishing | Shouldn't happen — publishing invalidates the cache. If you edited the database directly in phpMyAdmin, restart the app |
| `Too many connections` | Lower `DB_CONNECTION_LIMIT` (e.g. 3) |
