// Builds web assets from scripts/raw (see fetch-geodata.mjs):
//  public/geo/heightmap.png      16-bit elevation packed in R/G (Terrarium-derived)
//  public/geo/region-sat.webp    Sentinel-2 cloudless 2016 mosaic of the scene frame
//  public/images/aerial/*.webp   graded editorial crops (real imagery of each place)
//  src/data/geo/*.json           simplified OSM road + zone geometry, road-network distances
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { PNG } from "pngjs";

const RAW = path.resolve("scripts/raw");
const PUB = path.resolve("public");
const DATA = path.resolve("src/data/geo");

// Scene frame shared with src/data/geo/frame.json (and the 3D projector)
const FRAME = { west: 66.88, east: 68.15, south: 24.05, north: 25.15 };
const ELEV_MIN = -60;
const ELEV_MAX = 460;

const lon2x = (lon, z) => ((lon + 180) / 360) * 2 ** z;
const lat2y = (lat, z) => {
  const r = (lat * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z;
};

async function mosaic(kind, z, ext) {
  const dir = path.join(RAW, `${kind}-${z}`);
  const meta = JSON.parse(await fs.readFile(path.join(dir, "meta.json"), "utf8"));
  const cols = meta.x1 - meta.x0 + 1;
  const rows = meta.y1 - meta.y0 + 1;
  const comps = [];
  for (let x = meta.x0; x <= meta.x1; x++)
    for (let y = meta.y0; y <= meta.y1; y++)
      comps.push({ input: path.join(dir, `${x}_${y}.${ext}`), left: (x - meta.x0) * 256, top: (y - meta.y0) * 256 });
  const img = sharp({ create: { width: cols * 256, height: rows * 256, channels: 3, background: "#000" } }).composite(comps);
  const buf = await img.png().toBuffer();
  return { buf, meta, z };
}

/** pixel rect (in mosaic) for a lng/lat bbox */
function rectFor(m, w, s, e, n) {
  const left = Math.round((lon2x(w, m.z) - m.meta.x0) * 256);
  const right = Math.round((lon2x(e, m.z) - m.meta.x0) * 256);
  const top = Math.round((lat2y(n, m.z) - m.meta.y0) * 256);
  const bottom = Math.round((lat2y(s, m.z) - m.meta.y0) * 256);
  return { left, top, width: right - left, height: bottom - top };
}

/** Midnight duotone: luminance mapped from navy (#071321) to a muted steel-bone, keeping ~18% of source colour. */
async function gradeTo(img, file, quality = 80) {
  const buf = await img.png().toBuffer();
  const { data, info } = await sharp(buf).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const step = info.channels;
  const lo = [7, 19, 33], hi = [168, 178, 186];
  for (let i = 0; i < data.length; i += step) {
    const L = (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
    const t = Math.pow(L, 1.9) * 0.92;
    for (let c = 0; c < 3; c++) data[i + c] = Math.max(0, Math.min(255, (lo[c] + (hi[c] - lo[c]) * t) * 0.82 + data[i + c] * t * 0.18));
  }
  const out = sharp(data, { raw: { width: info.width, height: info.height, channels: info.channels } });
  return file.endsWith(".jpg") ? out.jpeg({ quality }).toFile(file) : out.webp({ quality }).toFile(file);
}

await fs.mkdir(path.join(PUB, "geo"), { recursive: true });
await fs.mkdir(path.join(PUB, "images/aerial"), { recursive: true });
await fs.mkdir(DATA, { recursive: true });

/* ---------------------------- Elevation ---------------------------- */
{
  const m = await mosaic("dem", 10, "png");
  const r = rectFor(m, FRAME.west, FRAME.south, FRAME.east, FRAME.north);
  const W = 512;
  const H = Math.round((W * r.height) / r.width);
  // Decode Terrarium at source resolution, then box-downsample (never resample encoded RGB).
  const full = await sharp(m.buf).extract(r).raw().toBuffer({ resolveWithObject: true });
  const fw = full.info.width, fh = full.info.height, ch = full.info.channels;
  const elev = new Float32Array(W * H);
  let emin = Infinity, emax = -Infinity;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const x0 = Math.floor((x / W) * fw), x1 = Math.max(x0 + 1, Math.floor(((x + 1) / W) * fw));
      const y0 = Math.floor((y / H) * fh), y1 = Math.max(y0 + 1, Math.floor(((y + 1) / H) * fh));
      let sum = 0, n = 0;
      for (let yy = y0; yy < y1; yy++)
        for (let xx = x0; xx < x1; xx++) {
          const i = (yy * fw + xx) * ch;
          sum += full.data[i] * 256 + full.data[i + 1] + full.data[i + 2] / 256 - 32768;
          n++;
        }
      const e = sum / n;
      elev[y * W + x] = e;
      emin = Math.min(emin, e);
      emax = Math.max(emax, e);
    }
  const png = new PNG({ width: W, height: H });
  for (let i = 0; i < W * H; i++) {
    const v = Math.round(Math.min(1, Math.max(0, (elev[i] - ELEV_MIN) / (ELEV_MAX - ELEV_MIN))) * 65535);
    png.data[i * 4] = v >> 8;
    png.data[i * 4 + 1] = v & 255;
    png.data[i * 4 + 2] = elev[i] <= 0 ? 255 : 0; // water mask
    png.data[i * 4 + 3] = 255;
  }
  await fs.writeFile(path.join(PUB, "geo/heightmap.png"), PNG.sync.write(png));
  await fs.writeFile(
    path.join(DATA, "frame.json"),
    JSON.stringify({ ...FRAME, width: W, height: H, elevMin: ELEV_MIN, elevMax: ELEV_MAX, observedMin: Math.round(emin), observedMax: Math.round(emax) }, null, 2)
  );
  console.log(`heightmap ${W}x${H}, elevation ${emin.toFixed(0)}..${emax.toFixed(0)} m`);
}

/* ---------------------------- Satellite ---------------------------- */
{
  const m = await mosaic("sat", 10, "jpg");
  const r = rectFor(m, FRAME.west, FRAME.south, FRAME.east, FRAME.north);
  // Phase 2: sharper regional texture from z11 tiles (falls back to z10)
  try {
    const m11 = await mosaic("sat", 11, "jpg");
    const r11 = rectFor(m11, FRAME.west, FRAME.south, FRAME.east, FRAME.north);
    await sharp(m11.buf).extract(r11).resize(4096).webp({ quality: 80 }).toFile(path.join(PUB, "geo/region-sat.webp"));
  } catch {
    await sharp(m.buf).extract(r).resize(2048).webp({ quality: 82 }).toFile(path.join(PUB, "geo/region-sat.webp"));
  }
  await gradeTo(sharp(m.buf).extract(r).resize(2400), path.join(PUB, "images/aerial/region.webp"), 78);
  console.log("region textures");
}
{
  const m = await mosaic("sat", 13, "jpg");
  // [name, centreLng, centreLat, spanLng]
  const crops = [
    ["gharo", 67.585, 24.75, 0.16],
    ["dhabeji", 67.5, 24.805, 0.14],
    ["port-qasim", 67.34, 24.785, 0.16],
    ["thatta", 67.9, 24.76, 0.14],
    ["fields", 67.72, 24.8, 0.12],
    ["coast", 67.48, 24.74, 0.18],
    ["corridor", 67.65, 24.78, 0.3],
  ];
  const mx0 = 67.25, mx1 = 67.98, my0 = 24.68, my1 = 24.9;
  for (const [name, cx, cy, span] of crops) {
    let w = cx - span / 2, e = cx + span / 2;
    if (w < mx0) { e += mx0 - w; w = mx0; }
    if (e > mx1) { w -= e - mx1; e = mx1; }
    const spanLat = (span * 9) / 16 * Math.cos((cy * Math.PI) / 180);
    let s = cy - spanLat / 2, n = cy + spanLat / 2;
    if (s < my0) { n += my0 - s; s = my0; }
    if (n > my1) { s -= n - my1; n = my1; }
    const r = rectFor(m, w, s, e, n);
    await gradeTo(sharp(m.buf).extract(r).resize(1920, 1080, { fit: "cover" }), path.join(PUB, `images/aerial/${name}.webp`), 80);
  }
  // Open Graph image
  await sharp(path.join(PUB, "images/aerial/corridor.webp")).resize(1200, 630, { fit: "cover" }).jpeg({ quality: 82 }).toFile(path.join(PUB, "og.jpg"));
  console.log("editorial crops");
}

/* ------------------------------- Hero ------------------------------- */
// Real Gharo surroundings: Sentinel-2 z14 texture + z12 Terrarium elevation + vegetation sampled from imagery.
const HERO = { west: 67.49, east: 67.71, south: 24.67, north: 24.81 };
{
  const sat = await mosaic("sat", 14, "jpg");
  const r = rectFor(sat, HERO.west, HERO.south, HERO.east, HERO.north);
  const crop = sharp(sat.buf).extract(r);
  await crop.clone().webp({ quality: 84 }).toFile(path.join(PUB, "geo/hero-sat.webp"));
  // mobile / low-tier variant
  await crop.clone().resize(1280).webp({ quality: 80 }).toFile(path.join(PUB, "geo/hero-sat-sm.webp"));

  // vegetation: dark-green pixels (NDVI-like proxy from RGB) become tree candidates
  const VW = 640;
  const { data, info } = await crop.clone().resize(VW).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const pts = [];
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let y = 0; y < info.height; y++)
    for (let x = 0; x < info.width; x++) {
      const i = (y * info.width + x) * info.channels;
      const R = data[i], G = data[i + 1], B = data[i + 2];
      const green = G - (R + B) / 2;
      const dark = (R + G + B) / 3;
      if (green > 6 && dark < 120 && rand() < 0.22) pts.push([+(x / info.width).toFixed(4), +(y / info.height).toFixed(4)]);
    }
  // cap and keep spatially spread
  const veg = pts.length > 6000 ? pts.filter((_, i) => i % Math.ceil(pts.length / 6000) === 0) : pts;
  await fs.writeFile(path.join(PUB, "geo/hero-veg.json"), JSON.stringify(veg));

  const dem = await mosaic("dem", 12, "png");
  const dr = rectFor(dem, HERO.west, HERO.south, HERO.east, HERO.north);
  const full = await sharp(dem.buf).extract(dr).raw().toBuffer({ resolveWithObject: true });
  const W = 256, H = Math.round((W * dr.height) / dr.width);
  const png = new PNG({ width: W, height: H });
  let emin = Infinity, emax = -Infinity;
  const elev = new Float32Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const xx = Math.min(full.info.width - 1, Math.floor((x / W) * full.info.width));
      const yy = Math.min(full.info.height - 1, Math.floor((y / H) * full.info.height));
      const i = (yy * full.info.width + xx) * full.info.channels;
      const e = full.data[i] * 256 + full.data[i + 1] + full.data[i + 2] / 256 - 32768;
      elev[y * W + x] = e;
      emin = Math.min(emin, e);
      emax = Math.max(emax, e);
    }
  for (let i = 0; i < W * H; i++) {
    const v = Math.round(Math.min(1, Math.max(0, (elev[i] - ELEV_MIN) / (ELEV_MAX - ELEV_MIN))) * 65535);
    png.data[i * 4] = v >> 8;
    png.data[i * 4 + 1] = v & 255;
    png.data[i * 4 + 2] = elev[i] <= 0 ? 255 : 0;
    png.data[i * 4 + 3] = 255;
  }
  await fs.writeFile(path.join(PUB, "geo/hero-height.png"), PNG.sync.write(png));
  await fs.writeFile(
    path.join(DATA, "hero-frame.json"),
    JSON.stringify({ ...HERO, texWidth: r.width, texHeight: r.height, demWidth: W, demHeight: H, elevMin: ELEV_MIN, elevMax: ELEV_MAX, observedMin: Math.round(emin), observedMax: Math.round(emax), vegetation: veg.length }, null, 2)
  );
  console.log(`hero texture ${r.width}x${r.height}, dem ${W}x${H} (${emin.toFixed(0)}..${emax.toFixed(0)} m), vegetation ${veg.length}`);
}

/* ------------------------------ Roads ------------------------------ */
function parseOsm(json) {
  const nodes = new Map();
  const ways = [];
  for (const e of json.elements) {
    if (e.type === "node") nodes.set(e.id, [e.lon, e.lat]);
    else if (e.type === "way") ways.push(e);
  }
  return { nodes, ways };
}
const inFrame = ([lng, lat], pad = 0.02) =>
  lng >= FRAME.west - pad && lng <= FRAME.east + pad && lat >= FRAME.south - pad && lat <= FRAME.north + pad;

function hav(a, b) {
  const R = 6371.0088, t = Math.PI / 180;
  const dLat = (b[1] - a[1]) * t, dLng = (b[0] - a[0]) * t;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * t) * Math.cos(b[1] * t) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let maxD = 0, idx = -1;
    const [x1, y1] = pts[a], [x2, y2] = pts[b];
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1e-12;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + x2 * y1 - y2 * x1) / len;
      if (d > maxD) { maxD = d; idx = i; }
    }
    if (maxD > tol && idx > 0) {
      keep[idx] = 1;
      stack.push([a, idx], [idx, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}
const round = (p) => [Math.round(p[0] * 1e5) / 1e5, Math.round(p[1] * 1e5) / 1e5];

const roadSets = [
  { file: "rel-n5.json", id: "n5", ref: "N-5", name: "N-5 National Highway", osm: "relation/3329631" },
  { file: "rel-m9.json", id: "m9", ref: "M-9", name: "Karachi–Hyderabad Motorway", osm: "relation/15747053" },
];

const graph = new Map(); // node id -> [[neighbour, km]]
const nodeCoord = new Map();
const roadsOut = [];
for (const set of roadSets) {
  const { nodes, ways } = parseOsm(JSON.parse(await fs.readFile(path.join(RAW, set.file), "utf8")));
  const lines = [];
  let km = 0;
  for (const w of ways) {
    const coords = w.nodes.map((id) => nodes.get(id)).filter(Boolean);
    if (!coords.some((c) => inFrame(c))) continue;
    if (w.tags?.highway && !/^(motorway|trunk|primary|motorway_link|trunk_link)$/.test(w.tags.highway)) continue;
    if (/_link$/.test(w.tags?.highway ?? "")) continue;
    for (let i = 1; i < w.nodes.length; i++) {
      const a = w.nodes[i - 1], b = w.nodes[i];
      const ca = nodes.get(a), cb = nodes.get(b);
      if (!ca || !cb || !inFrame(ca, 0.05)) continue;
      const d = hav(ca, cb);
      km += d;
      nodeCoord.set(a, ca);
      nodeCoord.set(b, cb);
      if (set.id === "n5") {
        if (!graph.has(a)) graph.set(a, []);
        if (!graph.has(b)) graph.set(b, []);
        graph.get(a).push([b, d]);
        graph.get(b).push([a, d]);
      }
    }
    lines.push(simplify(coords.filter((c) => inFrame(c, 0.05)), 0.00025).map(round));
  }
  roadsOut.push({ id: set.id, ref: set.ref, name: set.name, status: "existing", source: `https://www.openstreetmap.org/${set.osm}`, lines: lines.filter((l) => l.length > 1) });
  console.log(`${set.ref}: ${lines.length} ways in frame`);
}

// Bridge tiny gaps between consecutive OSM ways (<= 80 m) so the network is continuous
{
  const cell = 0.001;
  const grid = new Map();
  for (const [id] of graph) {
    const [x, y] = nodeCoord.get(id);
    const k = Math.floor(x / cell) + ":" + Math.floor(y / cell);
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(id);
  }
  let bridged = 0;
  for (const [id] of graph) {
    const [x, y] = nodeCoord.get(id);
    const gx = Math.floor(x / cell), gy = Math.floor(y / cell);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++)
      for (const o of grid.get((gx + dx) + ":" + (gy + dy)) ?? []) {
        if (o === id) continue;
        const d = hav(nodeCoord.get(id), nodeCoord.get(o));
        if (d < 0.08 && !graph.get(id).some(([n]) => n === o)) { graph.get(id).push([o, d]); bridged++; }
      }
  }
  console.log("bridged", bridged);
}
// Dijkstra along N-5 between town centres (snapped to nearest highway node)
function nearestNode(p) {
  let best = null, bd = Infinity;
  for (const [id] of graph) {
    const d = hav(p, nodeCoord.get(id));
    if (d < bd) { bd = d; best = id; }
  }
  return { node: best, offsetKm: bd };
}
function shortest(a, b) {
  const dist = new Map([[a, 0]]), prev = new Map(), done = new Set();
  const pq = [[0, a]];
  while (pq.length) {
    pq.sort((x, y) => x[0] - y[0]);
    const [d, u] = pq.shift();
    if (done.has(u)) continue;
    done.add(u);
    if (u === b) break;
    for (const [v, w] of graph.get(u) ?? []) {
      const nd = d + w;
      if (nd < (dist.get(v) ?? Infinity)) { dist.set(v, nd); prev.set(v, u); pq.push([nd, v]); }
    }
  }
  const pathIds = [];
  for (let c = b; c !== undefined; c = prev.get(c)) pathIds.unshift(c);
  return { km: dist.get(b), path: pathIds.map((id) => nodeCoord.get(id)) };
}

const stops = [
  ["karachi-quaidabad", "Karachi (Quaidabad, N-5)", [67.205, 24.873]],
  ["port-qasim", "Port Qasim turn-off", [67.35, 24.855]],
  ["dhabeji", "Dhabeji", [67.5012, 24.8116]],
  ["gharo", "Gharo", [67.581, 24.7409]],
  ["gujjo", "Gujjo", [67.7708, 24.7427]],
  ["thatta", "Thatta", [67.924, 24.7469]],
];
const snapped = stops.map(([id, label, p]) => ({ id, label, p, ...nearestNode(p) }));
const legs = [];
let corridor = [];
for (let i = 1; i < snapped.length; i++) {
  const r = shortest(snapped[i - 1].node, snapped[i].node);
  legs.push({ from: snapped[i - 1].id, to: snapped[i].id, km: Math.round(r.km * 10) / 10 });
  corridor = corridor.concat(i === 1 ? r.path : r.path.slice(1));
}
const corridorSimple = simplify(corridor, 0.0002).map(round);
await fs.writeFile(path.join(DATA, "roads.json"), JSON.stringify({ generated: new Date().toISOString().slice(0, 10), roads: roadsOut }));
await fs.writeFile(
  path.join(DATA, "corridor.json"),
  JSON.stringify(
    {
      generated: new Date().toISOString().slice(0, 10),
      method: "Shortest path along OSM N-5 relation 3329631 geometry between highway points nearest each town centre.",
      stops: snapped.map((s) => ({ id: s.id, label: s.label, snapOffsetKm: Math.round(s.offsetKm * 100) / 100, at: round(nodeCoord.get(s.node)) })),
      legs,
      path: corridorSimple,
    },
    null,
    1
  )
);
console.log("legs", legs);

/* ------------------------------ Zones ------------------------------ */
const zoneDefs = [
  ["way_1355651280", "bin-qasim-industrial-park", "Bin Qasim Industrial Park", "industrial"],
  ["way_349173781", "pakistan-steel-mills", "Pakistan Steel Mills", "industrial"],
  ["relation_12184807", "karachi-epz", "Karachi Export Processing Zone", "industrial"],
  ["way_521722596", "nwiz-port-qasim", "North Western Industrial Zone, Port Qasim", "industrial"],
  ["relation_15093659", "qict", "Qasim International Container Terminal", "port"],
  ["way_452185211", "port-qasim-coal-power", "Port Qasim Coal Power Plant", "energy"],
  ["way_245063536", "bin-qasim-power", "Bin Qasim Power Plant", "energy"],
  ["way_595231005", "three-gorges-wind", "Three Gorges First Wind Farm", "wind"],
  ["way_218814079", "makli-necropolis", "Makli Necropolis (UNESCO World Heritage Site)", "heritage"],
];
const zones = [];
for (const [file, id, name, kind] of zoneDefs) {
  const json = JSON.parse(await fs.readFile(path.join(RAW, "zones", file + ".json"), "utf8"));
  const { nodes, ways } = parseOsm(json);
  const rel = json.elements.find((e) => e.type === "relation");
  let ringWays = ways;
  if (rel) {
    const outer = new Set(rel.members.filter((m) => m.type === "way" && (m.role === "outer" || m.role === "")).map((m) => m.ref));
    ringWays = ways.filter((w) => outer.has(w.id));
  }
  // stitch ways into rings
  const segs = ringWays.map((w) => w.nodes.slice());
  const rings = [];
  while (segs.length) {
    let ring = segs.shift();
    let grown = true;
    while (grown && ring[0] !== ring[ring.length - 1]) {
      grown = false;
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i];
        if (s[0] === ring[ring.length - 1]) ring = ring.concat(s.slice(1));
        else if (s[s.length - 1] === ring[ring.length - 1]) ring = ring.concat(s.slice().reverse().slice(1));
        else if (s[s.length - 1] === ring[0]) ring = s.concat(ring.slice(1));
        else if (s[0] === ring[0]) ring = s.slice().reverse().concat(ring.slice(1));
        else continue;
        segs.splice(i, 1);
        grown = true;
        break;
      }
    }
    rings.push(simplify(ring.map((n) => nodes.get(n)).filter(Boolean), 0.00008).map(round));
  }
  const all = rings.flat();
  const c = all.reduce((a, p) => [a[0] + p[0] / all.length, a[1] + p[1] / all.length], [0, 0]);
  zones.push({ id, name, kind, osm: `https://www.openstreetmap.org/${file.replace("_", "/")}`, centroid: round(c), rings });
}
await fs.writeFile(path.join(DATA, "zones.json"), JSON.stringify({ generated: new Date().toISOString().slice(0, 10), zones }));
console.log(`zones ${zones.length}`);
