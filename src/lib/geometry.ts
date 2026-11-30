/** Polygon utilities for land boundaries (admin import/drawing + server validation). Rings are [lng, lat][]. */

export type Ring = [number, number][];

export function closeRing(r: Ring): Ring {
  if (r.length < 3) return r;
  const [a, b] = [r[0], r[r.length - 1]];
  return a[0] === b[0] && a[1] === b[1] ? r : [...r, a];
}

const R = 6378137;
/** Geodesic polygon area in m² (spherical approximation, accurate for parcel-scale polygons). */
export function ringAreaSqm(ring: Ring) {
  const r = closeRing(ring);
  let sum = 0;
  for (let i = 0; i < r.length - 1; i++) {
    const [x1, y1] = r[i];
    const [x2, y2] = r[i + 1];
    sum += ((x2 - x1) * Math.PI) / 180 * (2 + Math.sin((y1 * Math.PI) / 180) + Math.sin((y2 * Math.PI) / 180));
  }
  return Math.abs((sum * R * R) / 2);
}

function segIntersect(p1: [number, number], p2: [number, number], p3: [number, number], p4: [number, number]) {
  const d = (a: [number, number], b: [number, number], c: [number, number]) => (c[0] - a[0]) * (b[1] - a[1]) - (b[0] - a[0]) * (c[1] - a[1]);
  const d1 = d(p3, p4, p1), d2 = d(p3, p4, p2), d3 = d(p1, p2, p3), d4 = d(p1, p2, p4);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}

export interface RingCheck {
  ok: boolean;
  errors: string[];
  ring: Ring;
  areaSqm: number;
}

/** Validates a boundary: ≥3 distinct vertices, finite in-range coordinates, no self-intersection. */
export function validateRing(input: unknown): RingCheck {
  const errors: string[] = [];
  if (!Array.isArray(input)) return { ok: false, errors: ["Boundary must be a list of [lng, lat] coordinates."], ring: [], areaSqm: 0 };
  const ring = closeRing(
    input.filter((p): p is [number, number] => Array.isArray(p) && p.length >= 2 && Number.isFinite(+p[0]) && Number.isFinite(+p[1])).map((p) => [+p[0], +p[1]] as [number, number])
  );
  if (ring.length !== input.length && ring.length !== input.length + 1) errors.push("Some coordinates are not valid numbers.");
  if (ring.some(([x, y]) => x < -180 || x > 180 || y < -90 || y > 90)) errors.push("Coordinates must be longitude (−180…180), latitude (−90…90).");
  const distinct = new Set(ring.slice(0, -1).map((p) => p.join(","))).size;
  if (distinct < 3) errors.push("A boundary needs at least 3 distinct points.");
  const n = ring.length - 1;
  outer: for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      if (Math.abs(i - j) <= 1 || (i === 0 && j === n - 1)) continue;
      if (segIntersect(ring[i], ring[i + 1], ring[j], ring[j + 1])) {
        errors.push("The boundary crosses itself (self-intersection). Redraw or reorder the points.");
        break outer;
      }
    }
  const areaSqm = errors.length ? 0 : ringAreaSqm(ring);
  if (!errors.length && areaSqm < 1) errors.push("The boundary has no area.");
  return { ok: errors.length === 0, errors, ring, areaSqm };
}

/** "lng, lat" or "lat, lng" per line → ring. Detects Pakistan-range ordering (lat ≈ 23–37, lng ≈ 60–78). */
export function parseCoordinateText(text: string): Ring {
  const pts = text
    .split(/\n|;/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => l.split(/[\s,]+/).map(Number))
    .filter((p) => p.length >= 2 && p.every(Number.isFinite)) as number[][];
  return pts.map(([a, b]) => (a < 40 && b > 50 ? [b, a] : [a, b]) as [number, number]);
}

export interface ImportedFeature {
  ring: Ring;
  props: Record<string, unknown>;
}

/** GeoJSON (Feature, FeatureCollection, Polygon, MultiPolygon) → polygons (outer rings). */
export function parseGeoJSON(text: string): ImportedFeature[] {
  const j = JSON.parse(text);
  const out: ImportedFeature[] = [];
  const push = (g: { type: string; coordinates: unknown }, props: Record<string, unknown> = {}) => {
    if (g?.type === "Polygon") out.push({ ring: (g.coordinates as Ring[])[0], props });
    else if (g?.type === "MultiPolygon") (g.coordinates as Ring[][]).forEach((p) => out.push({ ring: p[0], props }));
  };
  if (j.type === "FeatureCollection") j.features.forEach((f: { geometry: { type: string; coordinates: unknown }; properties: Record<string, unknown> }) => push(f.geometry, f.properties ?? {}));
  else if (j.type === "Feature") push(j.geometry, j.properties ?? {});
  else push(j);
  return out;
}

/** KML <Polygon> outer boundaries → polygons (uses <name> of the Placemark when present). */
export function parseKML(text: string): ImportedFeature[] {
  const out: ImportedFeature[] = [];
  const placemarks = text.split(/<Placemark[\s>]/i).slice(1);
  const blocks = placemarks.length ? placemarks : [text];
  for (const b of blocks) {
    const name = /<name>([\s\S]*?)<\/name>/i.exec(b)?.[1]?.trim();
    const outer = /<outerBoundaryIs>[\s\S]*?<coordinates>([\s\S]*?)<\/coordinates>/i.exec(b)?.[1] ?? /<coordinates>([\s\S]*?)<\/coordinates>/i.exec(b)?.[1];
    if (!outer) continue;
    const ring = outer
      .trim()
      .split(/\s+/)
      .map((t) => t.split(",").map(Number))
      .filter((p) => p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]))
      .map((p) => [p[0], p[1]] as [number, number]);
    if (ring.length >= 3) out.push({ ring, props: name ? { name, plot: name } : {} });
  }
  return out;
}

export const ringCentroid = (ring: Ring): [number, number] => {
  const pts = closeRing(ring).slice(0, -1);
  return [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
};
