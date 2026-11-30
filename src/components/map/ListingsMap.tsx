"use client";
import { getMaplibre, withTileFallback } from "@/lib/maplibre";
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import type { Property } from "@/data/types";
import { formatAcres, formatPrice } from "@/lib/format";
import { corridor } from "@/data/geo";
import { locations } from "@/data/locations";
import { ATTRIBUTION, HOME_VIEW, baseStyle } from "./mapStyle";
import type * as ML from "maplibre-gl";

const maplibregl = getMaplibre();

/** Map view of a filtered set of listings. */
export default function ListingsMap({ items }: { items: Property[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const map = useRef<ML.Map | null>(null);
  const mk = useRef<ML.Marker[]>([]);
  const router = useRouter();

  useEffect(() => {
    if (!ref.current) return;
    let m: ML.Map;
    try {
      m = withTileFallback(new maplibregl.Map({ container: ref.current, style: baseStyle(), center: HOME_VIEW.center, zoom: 9, attributionControl: false }));
    } catch {
      return;
    }
    map.current = m;
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), "bottom-right");
    m.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: ATTRIBUTION }), "bottom-right");
    m.on("load", () => {
      m.addSource("corridor", { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: corridor.path } } });
      m.addLayer({ id: "corridor", type: "line", source: "corridor", paint: { "line-color": "#B9A17C", "line-width": 2.5, "line-opacity": 0.8 } });
    });
    locations
      .filter((l) => ["karachi", "port-qasim", "dhabeji", "gharo", "gujjo", "thatta", "mirpur-sakro"].includes(l.id))
      .forEach((l) => {
        const el = document.createElement("div");
        el.className = "gp-marker";
        if (l.isBrand) el.dataset.brand = "1";
        el.innerHTML = `<span class="gp-marker-dot"></span><span class="gp-marker-label">${l.short}</span>`;
        new maplibregl.Marker({ element: el, anchor: "left", offset: [-5, 0] }).setLngLat([l.lng, l.lat]).addTo(m);
      });
    return () => {
      m.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    mk.current.forEach((x) => x.remove());
    mk.current = items.map((p) => {
      const el = document.createElement("button");
      el.type = "button";
      el.className = "gp-prop";
      el.dataset.status = p.availability;
      el.setAttribute("aria-label", p.title);
      el.innerHTML = "<span></span>";
      const popup = new maplibregl.Popup({ offset: 12, closeButton: false }).setHTML(
        `<p style="font:500 9px var(--font-space-grotesk);letter-spacing:.16em;text-transform:uppercase;color:#B9A17C">${p.isDemo ? "Demonstration" : ""}</p><p style="font-size:15px;margin-top:2px">${p.title}</p><p style="font-size:12px;color:#94A3B8">${formatAcres(p.areaAcres)} · ${formatPrice(p.price)}</p><a href="/properties/${p.slug}" data-slug="${p.slug}" style="display:inline-block;margin-top:6px;font-size:11px;text-decoration:underline">View details →</a>`
      );
      popup.on("open", () => {
        popup.getElement()?.querySelector("a")?.addEventListener("click", (e: Event) => {
          e.preventDefault();
          router.push(`/properties/${p.slug}`);
        });
      });
      return new maplibregl.Marker({ element: el }).setLngLat([p.lng, p.lat]).setPopup(popup).addTo(m);
    });
    if (items.length) {
      const b = new maplibregl.LngLatBounds();
      items.forEach((p) => b.extend([p.lng, p.lat]));
      m.fitBounds(b, { padding: 80, maxZoom: 12, duration: 1200 });
    }
  }, [items, router]);

  return (
    <div className="absolute inset-0">
      <div ref={ref} className="h-full w-full" role="region" aria-label="Map of listed properties" />
    </div>
  );
}
