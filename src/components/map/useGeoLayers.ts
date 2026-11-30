"use client";
import { useEffect, useState } from "react";
import roadsJson from "@/data/geo/roads.json";
import zonesJson from "@/data/geo/zones.json";

export interface ClientGeoLayers {
  routes: { id: string; ref: string; name: string; status: string; source: string; lines: [number, number][][] }[];
  zones: { id: string; name: string; kind: string; status: string; osm: string; centroid: [number, number]; rings: [number, number][][] }[];
}

const initial: ClientGeoLayers = {
  routes: roadsJson.roads.map((r) => ({ ...r, status: "existing", lines: r.lines as [number, number][][] })),
  zones: zonesJson.zones.map((z) => ({ ...z, status: "existing", centroid: z.centroid as [number, number], rings: z.rings as [number, number][][] })),
};

let cache: ClientGeoLayers | null = null;

/** OSM-derived layers immediately; replaced by admin-managed layers from /api/geo when available. */
export function useGeoLayers() {
  const [layers, setLayers] = useState<ClientGeoLayers>(cache ?? initial);
  useEffect(() => {
    if (cache) return;
    let alive = true;
    fetch("/api/geo")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: ClientGeoLayers | null) => {
        if (!d || !alive) return;
        cache = d;
        setLayers(d);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  return layers;
}
