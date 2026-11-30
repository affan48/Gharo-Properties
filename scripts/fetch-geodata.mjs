// Fetches open geographic source data for the Gharo region.
//  - OpenStreetMap (ODbL) via Overpass API: places, highways, industrial zones, ports, wind farms
//  - AWS Terrain Tiles (Terrarium encoding, SRTM/GMTED/ETOPO derived) for elevation
//  - EOX Sentinel-2 cloudless 2016 (CC BY 4.0) for satellite imagery
// Output: scripts/raw/*  (consumed by scripts/build-assets.mjs)
import fs from "node:fs/promises";
import path from "node:path";

const RAW = path.resolve("scripts/raw");
const UA = "geodata-fetch/1.0";
const BBOX = "23.95,66.80,25.30,68.35"; // S,W,N,E

const OVERPASS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function overpass(name, query) {
  const out = path.join(RAW, `${name}.json`);
  try {
    await fs.access(out);
    console.log(`skip ${name} (cached)`);
    return;
  } catch {}
  let wait = 4000;
  for (let attempt = 0; attempt < 8; attempt++) {
    const url = OVERPASS[attempt % OVERPASS.length];
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "User-Agent": UA, "Content-Type": "application/x-www-form-urlencoded" },
        body: "data=" + encodeURIComponent(query),
        signal: AbortSignal.timeout(200000),
      });
      const text = await res.text();
      if (res.ok && text.trim().startsWith("{")) {
        const json = JSON.parse(text);
        await fs.writeFile(out, JSON.stringify(json));
        console.log(`ok ${name}: ${json.elements.length} elements (${url})`);
        return;
      }
      console.log(`retry ${name} (${res.status}) via ${url}`);
    } catch (e) {
      console.log(`retry ${name} (${e.message})`);
    }
    await sleep(wait);
    wait *= 1.6;
  }
  throw new Error(`failed ${name}`);
}

async function tile(url, file) {
  try {
    await fs.access(file);
    return;
  } catch {}
  for (let i = 0; i < 4; i++) {
    const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(30000) }).catch(() => ({ ok: false }));
    if (res.ok) {
      await fs.writeFile(file, Buffer.from(await res.arrayBuffer()));
      return;
    }
    await sleep(1500);
  }
  throw new Error("tile failed " + url);
}

const lon2x = (lon, z) => ((lon + 180) / 360) * 2 ** z;
const lat2y = (lat, z) => {
  const r = (lat * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z;
};

async function tiles(kind, z, w, s, e, n) {
  const dir = path.join(RAW, `${kind}-${z}`);
  await fs.mkdir(dir, { recursive: true });
  const x0 = Math.floor(lon2x(w, z)), x1 = Math.floor(lon2x(e, z));
  const y0 = Math.floor(lat2y(n, z)), y1 = Math.floor(lat2y(s, z));
  const jobs = [];
  for (let x = x0; x <= x1; x++)
    for (let y = y0; y <= y1; y++) {
      const url =
        kind === "dem"
          ? `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`
          : `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/${z}/${y}/${x}.jpg`;
      jobs.push([url, path.join(dir, `${x}_${y}.${kind === "dem" ? "png" : "jpg"}`)]);
    }
  for (let i = 0; i < jobs.length; i += 6) await Promise.all(jobs.slice(i, i + 6).map(([u, f]) => tile(u, f)));
  await fs.writeFile(path.join(dir, "meta.json"), JSON.stringify({ z, x0, x1, y0, y1 }));
  console.log(`ok ${kind} z${z}: ${jobs.length} tiles`);
}

await fs.mkdir(RAW, { recursive: true });

const useOverpass = !process.argv.includes("--tiles-only");
if (useOverpass) {
await overpass(
  "places",
  `[out:json][timeout:90];
  (
    node["place"~"city|town|village|suburb|hamlet|locality"]["name"~"gharo|dhabeji|thatta|gujjo|gujo|keti bandar|karachi|bin qasim|jhimpir|makli|mirpur sakro|ghorabari|ghora bari|sakro|landhi|ghaggar|ghagar|steel town|pipri|sonda|sujawal",i](${BBOX});
    node["place"~"city|town|village|suburb|hamlet|locality"]["name:en"~"gharo|dhabeji|thatta|gujjo|gujo|keti bandar|karachi|bin qasim|jhimpir|makli|mirpur sakro|ghorabari|ghora bari|sakro|landhi|ghaggar|ghagar|steel town|pipri|sonda|sujawal",i](${BBOX});
  );
  out;`
);

await overpass(
  "roads",
  `[out:json][timeout:180];
  (
    way["highway"~"^(motorway|trunk|motorway_link|trunk_link)$"](${BBOX});
    way["highway"="primary"](${BBOX});
  );
  out tags geom;`
);

await overpass(
  "zones",
  `[out:json][timeout:180];
  (
    way["landuse"="industrial"]["name"](${BBOX});
    relation["landuse"="industrial"]["name"](${BBOX});
    way["industrial"="port"](${BBOX});
    relation["industrial"="port"](${BBOX});
    way["landuse"="port"](${BBOX});
    relation["landuse"="port"](${BBOX});
    nwr["harbour"="yes"]["name"](${BBOX});
    way["power"="plant"](${BBOX});
    relation["power"="plant"](${BBOX});
    nwr["name"~"special economic zone|SEZ|industrial park|industrial estate|export processing",i](${BBOX});
  );
  out tags geom;`
);

await overpass(
  "turbines",
  `[out:json][timeout:120];
  node["generator:source"="wind"](${BBOX});
  out;`
);

}
// Elevation (Terrarium) and satellite imagery for the regional scene
await tiles("dem", 10, 66.85, 24.0, 68.3, 25.25);
await tiles("sat", 10, 66.85, 24.0, 68.3, 25.25);
// Higher-resolution satellite crops for editorial imagery
await tiles("sat", 13, 67.25, 24.68, 67.98, 24.9);
// Phase 2: sharper hero texture around Gharo, finer elevation, sharper regional texture
await tiles("sat", 14, 67.48, 24.66, 67.72, 24.82);
await tiles("dem", 12, 67.48, 24.66, 67.72, 24.82);
await tiles("sat", 11, 66.88, 24.05, 68.15, 25.15);
console.log("done");
