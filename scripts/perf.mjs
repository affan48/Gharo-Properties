// Measured (not estimated) page metrics from a real browser against a production build.
//   node scripts/perf.mjs [baseUrl]
// Notes: runs on this machine with SwiftShader software WebGL, so render-heavy numbers are pessimistic;
// network is localhost (no throttling). Writes scripts/raw/perf.json.
import { chromium } from "playwright-core";
import fs from "node:fs/promises";

const BASE = process.argv[2] ?? "http://localhost:3200";
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? "C:/Program Files/Google/Chrome/Application/chrome.exe" });
const out = {};
for (const [label, vp] of [["desktop", { width: 1440, height: 900 }], ["mobile", { width: 390, height: 844, isMobile: true, hasTouch: true }]]) {
  for (const path of ["/", "/properties", "/contact", "/privacy-policy"]) {
    const ctx = await b.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.isMobile, hasTouch: vp.hasTouch });
    await ctx.addInitScript(() => {
      sessionStorage.setItem("gp-intro", "1");
      window.__lcp = 0;
      window.__cls = 0;
      new PerformanceObserver((l) => l.getEntries().forEach((e) => (window.__lcp = e.startTime))).observe({ type: "largest-contentful-paint", buffered: true });
      new PerformanceObserver((l) => l.getEntries().forEach((e) => !e.hadRecentInput && (window.__cls += e.value))).observe({ type: "layout-shift", buffered: true });
    });
    const p = await ctx.newPage();
    const cdp = await ctx.newCDPSession(p);
    await cdp.send("Performance.enable");
    await p.goto(BASE + path, { waitUntil: "load", timeout: 120000 });
    await p.waitForTimeout(6000);
    const m = await p.evaluate(() => {
      const nav = performance.getEntriesByType("navigation")[0];
      const res = performance.getEntriesByType("resource");
      const sum = (f) => res.filter(f).reduce((a, r) => a + (r.transferSize || r.encodedBodySize || 0), 0);
      return {
        ttfbMs: Math.round(nav.responseStart),
        domContentLoadedMs: Math.round(nav.domContentLoadedEventEnd),
        loadMs: Math.round(nav.loadEventEnd),
        lcpMs: Math.round(window.__lcp),
        cls: Number(window.__cls.toFixed(4)),
        htmlKB: Math.round((nav.transferSize || nav.encodedBodySize) / 1024),
        jsKB: Math.round(sum((r) => /\.js(\?|$)/.test(r.name)) / 1024),
        cssKB: Math.round(sum((r) => /\.css(\?|$)/.test(r.name)) / 1024),
        imagesKB: Math.round(sum((r) => r.initiatorType === "img" || /\.(webp|avif|jpe?g|png)(\?|$)/.test(r.name)) / 1024),
        requests: res.length,
        canvasesAtTop: document.querySelectorAll("canvas").length,
      };
    });
    if (path === "/") {
      // heavy WebGL canvases should not all be alive at once
      const counts = [];
      const h = await p.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < h; y += Math.round(h / 8)) {
        await p.evaluate((y) => window.scrollTo(0, y), y);
        await p.waitForTimeout(1800);
        counts.push(await p.evaluate(() => [...document.querySelectorAll("canvas")].filter((c) => { const r = c.getBoundingClientRect(); return r.width > 50 && r.height > 50; }).length));
      }
      m.liveCanvasesWhileScrolling = counts;
      m.maxLiveCanvases = Math.max(...counts);
    }
    const metrics = Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((x) => [x.name, x.value]));
    m.jsHeapMB = Math.round(metrics.JSHeapUsedSize / 1048576);
    out[`${label} ${path}`] = m;
    console.log(label.padEnd(8), path.padEnd(16), JSON.stringify(m));
    await ctx.close();
  }
}
await b.close();
// static bundle facts from the build output
const chunks = await fs.readdir(".next/static/chunks").catch(() => []);
let total = 0;
for (const c of chunks) if (c.endsWith(".js")) total += (await fs.stat(`.next/static/chunks/${c}`)).size;
out.build = { jsChunks: chunks.filter((c) => c.endsWith(".js")).length, totalJsMB: Number((total / 1048576).toFixed(2)) };
console.log("build", JSON.stringify(out.build));
await fs.mkdir("scripts/raw", { recursive: true });
await fs.writeFile("scripts/raw/perf.json", JSON.stringify(out, null, 2));
