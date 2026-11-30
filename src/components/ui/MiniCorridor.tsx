import { corridor, roads, zones } from "@/data/geo";
import { locations } from "@/data/locations";
import { makeProjector } from "@/lib/geo";

/** Real-geometry SVG mini map (OSM N-5 + markers), projected in Web Mercator. Server-renderable. */
const VIEW = { west: 66.95, east: 68.05, south: 24.45, north: 25.1 };
const P = makeProjector({ ...VIEW, width: 1000 });
const H = Math.round(P.height);
const xy = (lng: number, lat: number) => {
  const [x, z] = P.project(lng, lat);
  return [(x + 500).toFixed(1), (z + H / 2).toFixed(1)];
};
const toPath = (pts: [number, number][]) => pts.map(([lng, lat], i) => `${i ? "L" : "M"}${xy(lng, lat).join(",")}`).join("");

const corridorD = toPath(corridor.path);
const m9 = roads.find((r) => r.id === "m9")!.lines.map(toPath);

export default function MiniCorridor({
  highlight = [],
  zonesOf = [],
  className = "",
  animate = true,
  labels = true,
}: {
  highlight?: string[];
  zonesOf?: string[];
  className?: string;
  animate?: boolean;
  labels?: boolean;
}) {
  const pts = locations.filter((l) => ["karachi", "port-qasim", "dhabeji", "gharo", "gujjo", "thatta", "jhimpir"].includes(l.id));
  return (
    <svg viewBox={`0 0 1000 ${H}`} className={className} role="img" aria-label="Map of the N-5 corridor from Karachi to Thatta">
      {zones
        .filter((z) => zonesOf.includes(z.kind))
        .map((z) => z.rings.map((r, i) => <path key={z.id + i} d={toPath(r) + "Z"} fill="rgba(185,161,124,0.18)" stroke="#B9A17C" strokeWidth="1" />))}
      {m9.map((d, i) => (
        <path key={i} d={d} fill="none" stroke="#94A3B8" strokeOpacity="0.35" strokeWidth="1.2" />
      ))}
      <path d={corridorD} fill="none" stroke="#EAE8E1" strokeOpacity="0.18" strokeWidth="2" />
      <path
        d={corridorD}
        fill="none"
        stroke="#B9A17C"
        strokeWidth="2.2"
        pathLength={1}
        style={animate ? { strokeDasharray: 1, strokeDashoffset: 0, animation: "gp-route 3.2s cubic-bezier(.65,0,.35,1) both" } : undefined}
      />
      {pts.map((l) => {
        const [x, y] = xy(l.lng, l.lat);
        const on = highlight.includes(l.id) || l.isBrand;
        return (
          <g key={l.id} transform={`translate(${x},${y})`}>
            {l.isBrand && <circle r="14" fill="none" stroke="#B9A17C" strokeOpacity="0.5" />}
            <circle r={on ? 5 : 3.2} fill={on ? "#B9A17C" : "#EAE8E1"} fillOpacity={on ? 1 : 0.6} />
            {labels && (
              <text x="10" y="-9" fill={on ? "#B9A17C" : "#94A3B8"} fontSize="15" fontFamily="var(--font-space-grotesk)" letterSpacing="1.5">
                {l.short?.toUpperCase()}
              </text>
            )}
          </g>
        );
      })}
      <style>{`@keyframes gp-route{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}`}</style>
    </svg>
  );
}
