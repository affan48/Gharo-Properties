import corridorJson from "@/data/geo/corridor.json";

/** Corridor distances measured along the OSM N-5 relation (see scripts/build-assets.mjs). */
export function legKm(from: string, to: string) {
  const ids = corridorJson.stops.map((s) => s.id);
  const [a, b] = [ids.indexOf(from), ids.indexOf(to)].sort((x, y) => x - y);
  if (a < 0) return 0;
  let km = 0;
  for (let i = a; i < b; i++) km += corridorJson.legs[i].km;
  return Math.round(km * 10) / 10;
}

const totalKm = Math.round(corridorJson.legs.reduce((s, l) => s + l.km, 0) * 10) / 10;

export const CORRIDOR_FIGURES = {
  totalKm,
  portToGharoKm: legKm("port-qasim", "gharo"),
  dhabejiToGharoKm: legKm("dhabeji", "gharo"),
  gharoToThattaKm: legKm("gharo", "thatta"),
};
