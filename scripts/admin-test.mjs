// Admin portal security checks + a render pass over every admin module (MySQL-backed).
//   node scripts/admin-test.mjs [baseUrl]
// Signed-in checks use TEST_ADMIN_EMAIL / TEST_ADMIN_PASSWORD (env or .devdb/credentials.local).
import { chromium } from "playwright-core";
import { existsSync, readFileSync } from "node:fs";
import fs from "node:fs/promises";

if (existsSync(".devdb/credentials.local"))
  for (const l of readFileSync(".devdb/credentials.local", "utf8").split(/\r?\n/)) {
    const m = /^(TEST_ADMIN_[A-Z]+)=(.*)$/.exec(l.trim());
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
const BASE = process.argv[2] ?? "http://localhost:3200";
const OUT = "scripts/raw/admin";
await fs.mkdir(OUT, { recursive: true });
const results = [];
const check = (name, ok, extra = "") => results.push(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? " — " + extra : ""}`);

// --- HTTP-level security checks (anonymous) ---
const get = (p, init) => fetch(BASE + p, { redirect: "manual", ...init });
for (const p of ["/api/admin/media", "/api/admin/enquiries/export", "/api/admin/documents/00000000-0000-0000-0000-000000000000"]) {
  const r = await get(p);
  check(`${p} rejects anonymous access`, r.status === 401, String(r.status));
}
for (const p of ["/api/admin/media/upload", "/api/admin/documents"]) {
  const fd = new FormData();
  fd.append("file", new Blob(["x"], { type: "image/png" }), "x.png");
  const r = await get(p, { method: "POST", body: fd });
  check(`${p} upload refused for anonymous users`, r.status === 401, String(r.status));
}
{
  const r = await get("/api/preview?path=/");
  const loc = r.headers.get("location") ?? "";
  check("draft preview requires staff login", r.status >= 300 && r.status < 400 && loc.includes("/admin/login"), `${r.status} → ${loc}`);
}
{
  const r = await get("/api/preview?path=//evil.example");
  check("preview path cannot redirect off-site", !(r.headers.get("location") ?? "").includes("evil.example"));
}
{
  const r = await get("/admin/properties", { headers: { Cookie: "gp_session=forged-token-value" } });
  const loc = r.headers.get("location") ?? "";
  check("forged session cookie does not grant access", (r.status >= 300 && r.status < 400 && loc.includes("/admin/login")) || !(await r.text()).includes("Total properties"), `${r.status}`);
}
{
  const r = await get("/robots.txt");
  const t = await r.text();
  check("robots.txt disallows /admin and /api", /Disallow: \/admin/.test(t) && /Disallow: \/api\//.test(t));
}
{
  const t = await (await get("/sitemap.xml")).text();
  check("sitemap excludes admin routes", !t.includes("/admin"));
}
{
  const r = await get("/admin");
  check("admin responses carry noindex", (r.headers.get("x-robots-tag") ?? "").includes("noindex"));
}
{
  const r = await get("/api/enquiry", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: "A" }) });
  check("enquiry validation rejects malformed input (422)", r.status === 422);
}
{
  const r = await get("/media/../../package.json");
  check("public media route refuses traversal", r.status === 404, String(r.status));
}

// --- Browser checks ---
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? "C:/Program Files/Google/Chrome/Application/chrome.exe" });
const p = await b.newPage({ viewport: { width: 1280, height: 860 } });
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
const serverErrors = [];
p.on("response", (r) => r.status() >= 500 && serverErrors.push(`${r.status()} ${new URL(r.url()).pathname}`));
await p.goto(BASE + "/admin", { waitUntil: "load" });
check("signed-out visitor is redirected to login", p.url().includes("/admin/login"));
check("login page has no setup / vendor notices", !/supabase|configuration required/i.test(await p.textContent("body")));
check("admin shell does not load public cinematic layers", (await p.locator("#main").count()) === 0 && (await p.locator('[aria-label="Loading Gharo Properties"]').count()) === 0);
await p.screenshot({ path: `${OUT}/admin-login.png` });
const { TEST_ADMIN_EMAIL: email, TEST_ADMIN_PASSWORD: password } = process.env;
if (email && password) {
  await p.fill("#email", email);
  await p.fill("#password", password);
  await p.click('button:has-text("Sign in")');
  await p.waitForURL("**/admin", { timeout: 20000, waitUntil: "commit" });
  await p.waitForSelector("text=Live figures from the database", { timeout: 20000 });
  check("admin login works", true);
  await p.screenshot({ path: `${OUT}/admin-dashboard.png`, fullPage: true });
  for (const path of ["/admin/pages", "/admin/sections", "/admin/properties", "/admin/properties/new", "/admin/rentals", "/admin/rentals/new", "/admin/land", "/admin/map", "/admin/map/chapters", "/admin/map/layers", "/admin/media", "/admin/enquiries", "/admin/settings", "/admin/users", "/admin/activity", "/admin/seo", "/admin/navigation", "/admin/header-footer", "/admin/animation", "/admin/services", "/admin/account", "/admin/policies"]) {
    await p.goto(BASE + path, { waitUntil: "load" });
    await p.waitForTimeout(400);
    const ok = (await p.locator("h1").count()) > 0 && !(await p.locator("text=Application error").count());
    check(`${path} renders`, ok);
    await p.screenshot({ path: `${OUT}${path.replace(/\//g, "_")}.png`, fullPage: true });
  }
  // detail pages from real rows
  for (const list of ["/admin/pages", "/admin/properties", "/admin/land", "/admin/enquiries", "/admin/policies"]) {
    await p.goto(BASE + list, { waitUntil: "load" });
    const href = await p.locator(`main a[href^="${list}/"]`).first().getAttribute("href").catch(() => null);
    if (!href) continue;
    await p.goto(BASE + href, { waitUntil: "load" });
    check(`${href} renders`, (await p.locator("h1").count()) > 0);
  }
} else check("signed-in checks", false, "TEST_ADMIN_EMAIL / TEST_ADMIN_PASSWORD not set");
await b.close();
check("no client errors on admin pages", errors.length === 0, errors.slice(0, 2).join(" | "));
check("no 5xx responses while browsing the admin", serverErrors.length === 0, serverErrors.slice(0, 4).join(" | "));
console.log(results.join("\n"));
const failed = results.filter((r) => r.startsWith("FAIL")).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
