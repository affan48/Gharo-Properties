/** Geographic helpers shared by the 3D scenes and maps. */

export const R_EARTH_KM = 6371.0088;

export function haversineKm(a: [number, number], b: [number, number]) {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b[1] - a[1]);
  const dLng = toRad(b[0] - a[0]);
  const s =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[1])) * Math.cos(toRad(b[1])) * Math.sin(dLng / 2) ** 2;
  return 2 * R_EARTH_KM * Math.asin(Math.sqrt(s));
}

export function polylineKm(coords: [number, number][]) {
  let d = 0;
  for (let i = 1; i < coords.length; i++) d += haversineKm(coords[i - 1], coords[i]);
  return d;
}

export const mercX = (lng: number) => (lng + 180) / 360;
export const mercY = (lat: number) => {
  const r = (lat * Math.PI) / 180;
  return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2;
};

export interface SceneFrame {
  /** bbox in lng/lat */
  west: number;
  south: number;
  east: number;
  north: number;
  /** scene width in world units (x axis) */
  width: number;
}

/** Projects lng/lat into a flat scene (x east, z south) using Web Mercator so it aligns with tiles. */
export function makeProjector(f: SceneFrame) {
  const x0 = mercX(f.west), x1 = mercX(f.east);
  const y0 = mercY(f.north), y1 = mercY(f.south);
  const height = (f.width * (y1 - y0)) / (x1 - x0);
  return {
    width: f.width,
    height,
    project(lng: number, lat: number): [number, number] {
      const x = ((mercX(lng) - x0) / (x1 - x0) - 0.5) * f.width;
      const z = ((mercY(lat) - y0) / (y1 - y0) - 0.5) * height;
      return [x, z];
    },
    /** 0..1 uv for texture lookup (v = 0 at north) */
    uv(lng: number, lat: number): [number, number] {
      return [(mercX(lng) - x0) / (x1 - x0), (mercY(lat) - y0) / (y1 - y0)];
    },
  };
}

export const formatCoord = (lng: number, lat: number) =>
  `${Math.abs(lat).toFixed(4)}°${lat >= 0 ? "N" : "S"}  ${Math.abs(lng).toFixed(4)}°${lng >= 0 ? "E" : "W"}`;
