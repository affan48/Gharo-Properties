import type { StyleSpecification } from "maplibre-gl";
import { roads, zones } from "@/data/geo";
import { locations } from "@/data/locations";
import type { Property } from "@/data/types";

// OpenStreetMap/OpenMapTiles credit is supplied by the vector source TileJSON; these cover the other sources.
export const ATTRIBUTION =
  'Terrain: <a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noopener">AWS Terrain Tiles</a> · Corridor data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';

export const REGION_BOUNDS: [[number, number], [number, number]] = [
  [66.9, 24.1],
  [68.15, 25.15],
];
export const HOME_VIEW = { center: [67.48, 24.78] as [number, number], zoom: 9.2, pitch: 35, bearing: -8 };

/**
 * Satellite imagery provider. Default: EOX Sentinel-2 cloudless 2016 (CC BY 4.0, ~10 m/px — soft at plot scale).
 * For sharper imagery set a LICENSED provider, e.g. MapTiler Satellite:
 *   NEXT_PUBLIC_SATELLITE_TILES=https://api.maptiler.com/tiles/satellite-v2/{z}/{x}/{y}.jpg?key=YOUR_KEY
 *   NEXT_PUBLIC_SATELLITE_ATTRIBUTION="© MapTiler © Maxar"  NEXT_PUBLIC_SATELLITE_MAXZOOM=20  NEXT_PUBLIC_SATELLITE_TILESIZE=512
 * Never use unofficial Google/Bing tile URLs.
 */
export const SATELLITE = {
  tiles: process.env.NEXT_PUBLIC_SATELLITE_TILES || "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg",
  attribution:
    process.env.NEXT_PUBLIC_SATELLITE_ATTRIBUTION ||
    'Sentinel-2 cloudless 2016 © <a href="https://s2maps.eu" target="_blank" rel="noopener">EOX</a> (CC BY 4.0)',
  maxzoom: Number(process.env.NEXT_PUBLIC_SATELLITE_MAXZOOM || 15),
  tileSize: Number(process.env.NEXT_PUBLIC_SATELLITE_TILESIZE || 256),
  isDefault: !process.env.NEXT_PUBLIC_SATELLITE_TILES,
};

/** Layers that make up the architectural (non-satellite) base. */
const OWN_LABELS = locations.flatMap((l) => [l.name, l.short ?? l.name]).concat(["Dabheji", "Dhabeji", "Ghaggar", "Gujo"]);

export const ARCH_LAYERS = ["base-land", "base-landuse", "base-water", "base-waterway", "base-roads-minor", "base-roads-major", "base-rail"];

export function baseStyle(): StyleSpecification {
  return {
    version: 8,
    glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
    sources: {
      ofm: { type: "vector", url: "https://tiles.openfreemap.org/planet" },
      satellite: {
        type: "raster",
        tiles: [SATELLITE.tiles],
        tileSize: SATELLITE.tileSize,
        maxzoom: SATELLITE.maxzoom,
        attribution: SATELLITE.attribution,
      },
      dem: {
        type: "raster-dem",
        tiles: ["https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"],
        encoding: "terrarium",
        tileSize: 256,
        maxzoom: 14,
      },
    },
    layers: [
      { id: "bg", type: "background", paint: { "background-color": "#071321" } },
      // Architectural base: minimal navy rendering of OpenStreetMap vector tiles (OpenFreeMap / OpenMapTiles schema)
      { id: "base-land", type: "background", paint: { "background-color": "#0B1B2D" } },
      { id: "base-landuse", type: "fill", source: "ofm", "source-layer": "landuse", filter: ["in", ["get", "class"], ["literal", ["industrial", "commercial", "residential", "retail"]]], paint: { "fill-color": ["match", ["get", "class"], "industrial", "#13293f", "#10243A"], "fill-opacity": 0.9 } },
      { id: "base-water", type: "fill", source: "ofm", "source-layer": "water", paint: { "fill-color": "#050E18" } },
      { id: "base-waterway", type: "line", source: "ofm", "source-layer": "waterway", paint: { "line-color": "#0A1A2B", "line-width": ["interpolate", ["linear"], ["zoom"], 8, 0.5, 14, 2] } },
      { id: "base-roads-minor", type: "line", source: "ofm", "source-layer": "transportation", minzoom: 11, filter: ["in", ["get", "class"], ["literal", ["secondary", "tertiary", "minor", "service", "track"]]], paint: { "line-color": "#1A3249", "line-width": ["interpolate", ["linear"], ["zoom"], 11, 0.4, 15, 2] } },
      { id: "base-roads-major", type: "line", source: "ofm", "source-layer": "transportation", filter: ["in", ["get", "class"], ["literal", ["motorway", "trunk", "primary"]]], paint: { "line-color": "#29445E", "line-width": ["interpolate", ["linear"], ["zoom"], 7, 0.6, 14, 3] } },
      { id: "base-rail", type: "line", source: "ofm", "source-layer": "transportation", filter: ["==", ["get", "class"], "rail"], paint: { "line-color": "#22394F", "line-width": 1, "line-dasharray": [3, 2] } },
      {
        id: "base-satellite",
        type: "raster",
        source: "satellite",
        layout: { visibility: "none" },
        paint: { "raster-saturation": -0.55, "raster-brightness-max": 0.72, "raster-contrast": 0.08 },
      },
      {
        id: "hillshade",
        type: "hillshade",
        source: "dem",
        layout: { visibility: "none" },
        paint: { "hillshade-shadow-color": "#02070d", "hillshade-highlight-color": "#3a5672", "hillshade-accent-color": "#0b1b2d", "hillshade-exaggeration": 0.55 },
      },
      {
        id: "base-places",
        type: "symbol",
        source: "ofm",
        "source-layer": "place",
        // skip places we already mark with our own labelled markers
        filter: [
          "all",
          ["in", ["get", "class"], ["literal", ["city", "town", "village"]]],
          ["!", ["in", ["coalesce", ["get", "name:latin"], ["get", "name_en"], ["get", "name"]], ["literal", OWN_LABELS]]],
        ],
        minzoom: 9.5,
        layout: {
          "text-field": ["coalesce", ["get", "name:latin"], ["get", "name_en"], ["get", "name"]],
          "text-font": ["Noto Sans Regular"],
          "text-size": ["match", ["get", "class"], "city", 12, 10],
          "text-transform": "uppercase",
          "text-letter-spacing": 0.14,
        },
        paint: { "text-color": "#6F7F93", "text-halo-color": "#071321", "text-halo-width": 1.2 },
      },
    ],
  };
}

export function roadsFC(l: { routes: { id: string; ref: string; name: string; status: string; lines: [number, number][][] }[] }) {
  return {
    type: "FeatureCollection" as const,
    features: l.routes.map((r) => ({ type: "Feature" as const, properties: { id: r.id, ref: r.ref, name: r.name, status: r.status }, geometry: { type: "MultiLineString" as const, coordinates: r.lines } })),
  };
}
export function zonesFC(l: { zones: { id: string; name: string; kind: string; osm: string; rings: [number, number][][] }[] }) {
  return {
    type: "FeatureCollection" as const,
    features: l.zones.map((z) => ({
      type: "Feature" as const,
      properties: { id: z.id, name: z.name, kind: z.kind === "energy" ? "industrial" : z.kind, osm: z.osm },
      geometry: {
        type: "MultiPolygon" as const,
        coordinates: z.rings.filter((r) => r.length > 3).map((r) => [r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1] ? r : [...r, r[0]]]),
      },
    })),
  };
}

export const roadsGeoJSON = {
  type: "FeatureCollection" as const,
  features: roads.map((r) => ({
    type: "Feature" as const,
    properties: { id: r.id, ref: r.ref, name: r.name, status: r.status },
    geometry: { type: "MultiLineString" as const, coordinates: r.lines },
  })),
};

export const zonesGeoJSON = {
  type: "FeatureCollection" as const,
  features: zones.map((z) => ({
    type: "Feature" as const,
    properties: { id: z.id, name: z.name, kind: z.kind === "energy" ? "industrial" : z.kind, osm: z.osm },
    geometry: {
      type: "MultiPolygon" as const,
      coordinates: z.rings.filter((r) => r.length > 3).map((r) => [r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1] ? r : [...r, r[0]]]),
    },
  })),
};

export const locationsGeoJSON = {
  type: "FeatureCollection" as const,
  features: locations.map((l) => ({
    type: "Feature" as const,
    properties: { id: l.id, name: l.name, kind: l.kind },
    geometry: { type: "Point" as const, coordinates: [l.lng, l.lat] },
  })),
};

export const parcelsGeoJSON = (props: Property[]) => ({
  type: "FeatureCollection" as const,
  features: props
    .filter((p) => p.parcel)
    .map((p) => ({
      type: "Feature" as const,
      properties: { slug: p.slug, title: p.title, surveyed: p.parcel!.surveyed },
      geometry: { type: "Polygon" as const, coordinates: [p.parcel!.polygon] },
    })),
});
