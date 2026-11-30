// Captures review screenshots (desktop + mobile).  node scripts/screens.mjs [baseUrl] [filter]
// Output: scripts/raw/screens/*.png (git-ignored)
import { chromium } from "playwright-core";
import fs from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";

const BASE = process.argv[2] ?? "http://localhost:3200";
const ONLY = process.argv[3] ?? "";
const OUT = "scripts/raw/screens";
await fs.mkdir(OUT, { recursive: true });
if (existsSync(".devdb/credentials.local"))
  for (const l of readFileSync(".devdb/credentials.local", "utf8").split(/\r?\n/)) {
    const m = /^(TEST_ADMIN_[A-Z]+)=(.*)$/.exec(l.trim());
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }

const b = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? "C:/Program Files/Google/Chrome/Application/chrome.exe" });
const errors = [];
const shot = async (page, name, opts = {}) => {
  if (ONLY && !name.includes(ONLY)) return;
  await page.screenshot({ path: `${OUT}/${name}.png`, timeout: 90000, ...opts }).catch((e) => errors.push(`${name}: ${e.message.slice(0, 80)}`));
};
const toFooter = async (p) => {
  await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await p.waitForTimeout(1500);
};

for (const [label, vp] of [
  ["desktop", { width: 1440, height: 900 }],
  ["mobile", { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }],
]) {
  const ctx = await b.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.isMobile, hasTouch: vp.hasTouch, deviceScaleFactor: vp.deviceScaleFactor ?? 1 });
  await ctx.addInitScript(() => sessionStorage.setItem("gp-intro", "1"));
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(`[${label}] ${p.url()} ${e.message.slice(0, 200)}`));
  const go = async (path) => {
    await p.goto(BASE + path, { waitUntil: "load", timeout: 90000 });
    await p.waitForTimeout(2500);
  };
  if (!ONLY || "home".includes(ONLY) || ONLY.startsWith(label)) {
    await go("/");
    await shot(p, `${label}-home`);
    await p.evaluate(() => window.scrollTo(0, 900));
    await p.waitForTimeout(1200);
    await shot(p, `${label}-header-scrolled`);
    const conn = await p.evaluate(() => { const el = document.getElementById("connectivity"); return el ? el.offsetTop + 200 : 0; });
    await p.evaluate((y) => window.scrollTo(0, y), conn);
    await p.waitForTimeout(4000);
    await shot(p, `${label}-connectivity`);
    const land = await p.evaluate(() => { const el = document.querySelector("[data-land-explorer], #land-explorer"); return el ? el.getBoundingClientRect().top + window.scrollY : 0; });
    if (land) {
      await p.evaluate((y) => window.scrollTo(0, y), land);
      await p.waitForTimeout(5000);
      await shot(p, `${label}-land-explorer`);
    }
    await toFooter(p);
    await shot(p, `${label}-footer`);
  }
  if (label === "mobile") {
    await go("/");
    await p.click('button[aria-controls="site-menu"]').catch(() => {});
    await p.waitForTimeout(1500);
    await shot(p, `mobile-navigation`);
  }
  for (const path of ["/properties", "/contact", "/privacy-policy", "/investment-disclaimer"]) {
    const name = `${label}-${path.slice(1)}`;
    if (ONLY && !name.includes(ONLY)) continue;
    await go(path);
    await shot(p, name);
    if (path.includes("policy")) await shot(p, `${name}-full`, { fullPage: true });
  }
  await ctx.close();
}

// admin policy manager (desktop + mobile)
if (process.env.TEST_ADMIN_EMAIL && (!ONLY || "admin".includes(ONLY) || ONLY.startsWith("admin"))) {
  for (const [label, vp] of [["desktop", { width: 1440, height: 900 }], ["mobile", { width: 390, height: 844 }]]) {
    const ctx = await b.newContext({ viewport: vp });
    const p = await ctx.newPage();
    await p.goto(BASE + "/admin/login", { waitUntil: "load" });
    await p.fill("#email", process.env.TEST_ADMIN_EMAIL);
    await p.fill("#password", process.env.TEST_ADMIN_PASSWORD);
    await p.click('button:has-text("Sign in")');
    await p.waitForURL("**/admin", { timeout: 30000, waitUntil: "commit" });
    await p.goto(BASE + "/admin/policies", { waitUntil: "load" });
    await shot(p, `admin-policies-${label}`, { fullPage: true });
    const href = await p.locator('main a[href^="/admin/policies/"]').first().getAttribute("href");
    await p.goto(BASE + href, { waitUntil: "load" });
    await p.waitForTimeout(2000);
    await shot(p, `admin-policy-editor-${label}`, { fullPage: true });
    await ctx.close();
  }
}
await b.close();
console.log(errors.length ? "ERRORS:\n" + errors.join("\n") : "no page errors");
