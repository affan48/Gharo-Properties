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
