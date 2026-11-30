// Development-mode smoke check (run against `next dev`): runtime errors, hydration errors, React warnings.
//   node scripts/dev-check.mjs http://localhost:3400
import { chromium } from "playwright-core";

const BASE = process.argv[2] ?? "http://localhost:3400";
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? "C:/Program Files/Google/Chrome/Application/chrome.exe" });
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
await ctx.addInitScript(() => {
  sessionStorage.setItem("gp-intro", "1");
  const real = performance.now.bind(performance);
  let offset = 0;
  performance.now = () => real() + offset;
  window.__jump = (ms) => (offset += ms);
});
const p = await ctx.newPage();
const problems = [];
p.on("pageerror", (e) => problems.push(`pageerror ${p.url()}: ${e.message.slice(0, 200)}`));
p.on("console", (m) => {
  const t = m.text();
  if (m.type() === "error" && !/Failed to load resource: the server responded with a status of 404/.test(t)) problems.push(`console.error ${p.url()}: ${t.slice(0, 200)}`);
  if (/hydration|did not match/i.test(t)) problems.push(`hydration ${p.url()}: ${t.slice(0, 200)}`);
});
let pass = 0;
for (const path of ["/", "/privacy-policy", "/properties", "/contact", "/admin/login"]) {
  const before = problems.length;
  const r = await p.goto(BASE + path, { waitUntil: "load", timeout: 240000 });
  await p.waitForTimeout(path === "/" ? 12000 : 4000);
  if (path === "/") {
    for (const ms of [250_000, 600_000]) {
      await p.evaluate((ms) => window.__jump(ms), ms);
      await p.waitForTimeout(2000);
    }
  }
  const ok = r.status() === (path === "/admin/login" ? 200 : 200) && problems.length === before;
  if (ok) pass++;
  console.log(`${ok ? "PASS" : "FAIL"}  [dev] ${path} (${r.status()})`);
}
await b.close();
problems.forEach((x) => console.log("  " + x));
console.log(`\n${pass}/5 passed`);
process.exit(pass === 5 ? 0 : 1);
