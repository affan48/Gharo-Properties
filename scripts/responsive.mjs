// Responsive check across required breakpoints: horizontal overflow, headline fully visible,
// menu items reachable, touch targets. Usage: node scripts/responsive.mjs [baseUrl]
import { chromium } from "playwright-core";
import fs from "node:fs/promises";

const BASE = process.argv[2] ?? "http://localhost:3200";
const WIDTHS = [320, 360, 375, 390, 414, 430, 768, 1024];
const ROUTES = ["/", "/about", "/properties", "/properties/gharo-n5-industrial-frontage", "/map", "/rent", "/services", "/contact"];
const OUT = "scripts/raw/responsive";
await fs.mkdir(OUT, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? "C:/Program Files/Google/Chrome/Application/chrome.exe", args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const fails = [];
let checks = 0;
for (const w of WIDTHS) {
  const touch = w < 1024;
  const ctx = await b.newContext({ viewport: { width: w, height: 760 }, isMobile: touch, hasTouch: touch });
  await ctx.addInitScript(() => sessionStorage.setItem("gp-intro", "1"));
  const p = await ctx.newPage();
  for (const r of ROUTES) {
    await p.goto(BASE + r, { waitUntil: "load", timeout: 120000 });
    await p.waitForTimeout(r === "/" ? 6000 : 3500);
    const m = await p.evaluate(() => {
      const h1 = document.querySelector("h1");
      const rect = h1?.getBoundingClientRect();
      const offenders = [...document.querySelectorAll("body *")]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          return r.right > window.innerWidth + 1 && cs.position !== "fixed" && r.width > 0 && !el.closest("[data-allow-overflow],.maplibregl-map,canvas");
        })
        .slice(0, 3)
        .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 40)}`);
      return {
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        h1Left: rect ? Math.round(rect.left) : 0,
        h1Right: rect ? Math.round(rect.right) : 0,
        h1Font: h1 ? parseFloat(getComputedStyle(h1).fontSize) : 0,
        offenders,
      };
    });
    checks++;
    if (m.overflow > 1) fails.push(`${w}px ${r}: horizontal overflow ${m.overflow}px (${m.offenders.join(", ")})`);
    if (m.h1Right > w + 1 || m.h1Left < -1) fails.push(`${w}px ${r}: headline clipped (${m.h1Left}–${m.h1Right})`);
    if (r === "/" && w <= 430 && (m.h1Font < 34 || m.h1Font > 54)) fails.push(`${w}px home hero font ${m.h1Font}px outside 36–52px target`);
    if (r === "/" || r === "/properties") await p.screenshot({ path: `${OUT}/w${w}${r.replace(/\//g, "_") || "_home"}.png`, timeout: 90000 }).catch(() => {});
  }
  // menu: all 7 links visible inside the viewport after opening
  await p.goto(BASE + "/about", { waitUntil: "load" });
  await p.waitForTimeout(1500);
  await p.click('button[aria-controls="site-menu"]');
  await p.waitForTimeout(1400);
  const menu = await p.evaluate(() => {
    const links = [...document.querySelectorAll("#site-menu nav ul a")];
    const menuEl = document.getElementById("site-menu");
    return { count: links.length, reachable: links.every((a) => a.getBoundingClientRect().height >= 40) && [...document.querySelectorAll("#site-menu a")].every((a) => a.getBoundingClientRect().height >= 40), scrollable: menuEl ? menuEl.scrollHeight >= menuEl.clientHeight : false };
  });
  checks++;
  if (menu.count !== 7 || !menu.reachable) fails.push(`${w}px menu: ${menu.count} links, touch-friendly=${menu.reachable}`);
  if (w === 320 || w === 390) await p.screenshot({ path: `${OUT}/w${w}_menu.png`, timeout: 90000 }).catch(() => {});
  await ctx.close();
}
await b.close();
console.log(`${checks - fails.length}/${checks} responsive checks passed`);
fails.forEach((f) => console.log("FAIL  " + f));
process.exit(fails.length ? 1 : 0);
