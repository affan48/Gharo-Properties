"use client";
import { getMaplibre, withTileFallback } from "@/lib/maplibre";
import { useEffect, useRef, useState } from "react";
import { corridor } from "@/data/geo";
import { ARCH_LAYERS, ATTRIBUTION, baseStyle, roadsGeoJSON } from "./mapStyle";
import type * as ML from "maplibre-gl";

const maplibregl = getMaplibre();

/** Compact map: a single point (and optional parcel) in the context of the N-5 corridor. */
export default function PropertyMap({
  lng,
  lat,
  zoom = 12,
  polygon,
  label,
  className = "",
}: {
  lng: number;
  lat: number;
  zoom?: number;
  polygon?: [number, number][];
  label?: string;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<"dark" | "satellite">("dark");
  const mapRef = useRef<ML.Map | null>(null);

  useEffect(() => {
    if (!ref.current) return;
    let m: ML.Map;
    try {
      m = withTileFallback(new maplibregl.Map({
        container: ref.current,
        style: baseStyle(),
        center: [lng, lat],
        zoom,
        pitch: 30,
        attributionControl: false,
        cooperativeGestures: true,
      }));
    } catch {
      return;
    }
    mapRef.current = m;
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), "bottom-right");
    m.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: ATTRIBUTION }), "bottom-right");
    m.on("load", () => {
      m.addSource("roads", { type: "geojson", data: roadsGeoJSON });
      m.addSource("corridor", { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: corridor.path } } });
      m.addLayer({ id: "roads", type: "line", source: "roads", paint: { "line-color": "#94A3B8", "line-width": 1.5, "line-opacity": 0.7 } });
      m.addLayer({ id: "corridor", type: "line", source: "corridor", paint: { "line-color": "#B9A17C", "line-width": 3 } });
      if (polygon) {
        m.addSource("parcel", { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [polygon] } } });
        m.addLayer({ id: "parcel-fill", type: "fill", source: "parcel", paint: { "fill-color": "#B9A17C", "fill-opacity": 0.18 } });
        m.addLayer({ id: "parcel-line", type: "line", source: "parcel", paint: { "line-color": "#B9A17C", "line-width": 2, "line-dasharray": [2, 1.5] } });
      }
    });
    const el = document.createElement("div");
    el.className = "gp-marker";
    el.dataset.brand = "1";
    el.innerHTML = `<span class="gp-marker-dot"></span>${label ? `<span class="gp-marker-label">${label.replace(/</g, "&lt;")}</span>` : ""}`;
    new maplibregl.Marker({ element: el, anchor: "left", offset: [-6, 0] }).setLngLat([lng, lat]).addTo(m);
    return () => {
      m.remove();
      mapRef.current = null;
    };
  }, [lng, lat, zoom, polygon, label]);

  useEffect(() => {
    const m = mapRef.current;
    if (!m) return;
    const apply = () => {
      ARCH_LAYERS.forEach((id) => m.setLayoutProperty(id, "visibility", mode === "dark" ? "visible" : "none"));
      m.setLayoutProperty("base-satellite", "visibility", mode === "satellite" ? "visible" : "none");
    };
    if (m.isStyleLoaded()) apply();
    else m.once("load", apply);
  }, [mode]);

  return (
    <div className={`relative overflow-hidden border hairline bg-ink ${className}`}>
      <div className="absolute inset-0">
        <div ref={ref} className="h-full w-full" role="region" aria-label={`Map${label ? ` of ${label}` : ""}`} />
      </div>
      <div className="absolute left-3 top-3 flex border hairline bg-ink/90 p-1">
        {(["dark", "satellite"] as const).map((m) => (
          <button key={m} onClick={() => setMode(m)} aria-pressed={mode === m} className={`t-label px-3 py-1.5 !text-[9px] ${mode === m ? "bg-bone text-ink" : "text-bone"}`}>
            {m === "dark" ? "Map" : "Satellite"}
          </button>
        ))}
      </div>
    </div>
  );
}
