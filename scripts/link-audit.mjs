// Crawls every internal link reachable from "/" (server-rendered HTML) and checks for broken links and
// basic technical SEO.   node scripts/link-audit.mjs [baseUrl]
const BASE = (process.argv[2] ?? "http://localhost:3200").replace(/\/$/, "");
const seen = new Map();
const queue = ["/"];
const problems = [];
const pages = [];
while (queue.length && seen.size < 150) {
  const path = queue.shift();
  if (seen.has(path)) continue;
  const r = await fetch(BASE + path, { redirect: "manual" });
  seen.set(path, r.status);
  if (r.status >= 300 && r.status < 400) {
    const loc = r.headers.get("location") ?? "";
    if (loc.startsWith("/") && !seen.has(loc)) queue.push(loc);
    continue;
  }
  if (r.status !== 200) {
    problems.push(`${path} → HTTP ${r.status}`);
    continue;
  }
  if (!(r.headers.get("content-type") ?? "").includes("text/html")) continue;
  const html = await r.text();
  const h1 = (html.match(/<h1[\s>]/g) ?? []).length;
  const title = html.match(/<title>([^<]*)<\/title>/)?.[1] ?? "";
  const desc = html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? "";
  const canonical = html.match(/<link rel="canonical" href="([^"]*)"/)?.[1] ?? "";
  const imgsNoAlt = (html.match(/<img(?![^>]*\balt=)[^>]*>/g) ?? []).length;
  const ld = (html.match(/application\/ld\+json/g) ?? []).length;
  const robots = html.match(/<meta name="robots" content="([^"]*)"/)?.[1] ?? "";
  pages.push({ path, h1, titleLen: title.length, descLen: desc.length, canonical, imgsNoAlt, ld, robots });
  if (h1 !== 1) problems.push(`${path}: ${h1} <h1> elements (expected 1)`);
  if (!title) problems.push(`${path}: missing <title>`);
  if (desc.length < 50) problems.push(`${path}: meta description missing/short (${desc.length})`);
  if (!canonical) problems.push(`${path}: missing canonical`);
  if (imgsNoAlt) problems.push(`${path}: ${imgsNoAlt} <img> without alt`);
  if (!ld) problems.push(`${path}: no JSON-LD structured data`);
  for (const m of html.matchAll(/href="([^"#?]*)(?:[?#][^"]*)?"/g)) {
    const href = m[1];
    if (!href.startsWith("/") || href.startsWith("//")) continue;
    if (/^\/(admin|api|_next|media)\b/.test(href) || /\.(png|jpe?g|webp|svg|ico|xml|txt|json|mjs|js|css|woff2?)$/i.test(href)) continue;
    if (!seen.has(href) && !queue.includes(href)) queue.push(href);
  }
}
// static assets referenced by pages
for (const asset of ["/robots.txt", "/sitemap.xml", "/icon.svg", "/og.jpg", "/maplibre/maplibre-gl-worker.mjs"]) {
  const r = await fetch(BASE + asset);
  if (r.status !== 200) problems.push(`${asset} → HTTP ${r.status}`);
}
console.log(`crawled ${seen.size} internal URLs (${pages.length} HTML pages)`);
for (const p of pages) console.log(`  ${p.path.padEnd(48)} h1=${p.h1} title=${p.titleLen} desc=${p.descLen} ld=${p.ld}${p.robots ? " robots=" + p.robots : ""}`);
const broken = [...seen].filter(([, s]) => s >= 400 && s !== 404);
console.log(problems.length ? `\nPROBLEMS (${problems.length}):\n  ` + problems.join("\n  ") : "\nno broken links or SEO problems found");
console.log(`\n${problems.length ? "FAIL" : "PASS"}  link + SEO audit — ${pages.length - new Set(problems.map((p) => p.split(":")[0])).size}/${pages.length} pages clean${broken.length ? `, ${broken.length} 4xx/5xx` : ""}`);
process.exit(problems.length ? 1 : 0);
