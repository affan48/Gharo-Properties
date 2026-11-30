"use client";
import * as maplibregl from "maplibre-gl";

let configured = false;
/** Points MapLibre at the worker copied to /public (bundlers cannot resolve its import.meta.url worker). */
export function getMaplibre() {
  if (!configured && typeof window !== "undefined") {
    maplibregl.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
    configured = true;
  }
  return maplibregl;
}

type MLMap = InstanceType<typeof maplibregl.Map>;

/**
 * Graceful handling of external tile failures (network errors, rate limits, undecodable images).
 * Tile errors are logged as warnings with their source; after repeated failures the affected source is
 * degraded — terrain is switched off for a failing DEM, and a failing raster (satellite) layer is hidden
 * so the vector base map remains usable. Other map errors are still reported as errors.
 */
export function withTileFallback(map: MLMap, threshold = 8) {
  const fails = new Map<string, number>();
  const degraded = new Set<string>();
  map.on("error", (ev) => {
    const e = ev as unknown as { error?: Error; sourceId?: string };
    const src = e.sourceId;
    const msg = e.error?.message ?? String(e.error ?? "unknown error");
    if (!src) {
      console.error("[map]", e.error ?? e);
      return;
    }
    const n = (fails.get(src) ?? 0) + 1;
    fails.set(src, n);
    if (n <= 3) console.warn(`[map] tile from "${src}" failed: ${msg}`);
    if (n < threshold || degraded.has(src)) return;
    degraded.add(src);
    try {
      const source = map.getSource(src) as { type?: string } | undefined;
      if (source?.type === "raster-dem") {
        if (map.getTerrain()?.source === src) map.setTerrain(null);
      }
      for (const l of map.getStyle()?.layers ?? []) if ("source" in l && l.source === src) map.setLayoutProperty(l.id, "visibility", "none");
      console.warn(`[map] "${src}" kept failing — layer hidden, base map still available.`);
    } catch (err) {
      console.warn("[map] could not degrade failing source", err);
    }
  });
  return map;
}
