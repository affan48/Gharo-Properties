import Image from "next/image";
import Link from "next/link";
import type { Property } from "@/data/types";
import { availabilityLabel, categoryLabel, formatAcres, formatPrice } from "@/lib/format";
import { DemoBadge } from "@/components/ui/Reveal";

/** Normalises a parcel ring into a 100×100 SVG path. */
function parcelPath(p: Property) {
  if (!p.parcel) return null;
  const ring = p.parcel.polygon;
  const xs = ring.map((c) => c[0]);
  const ys = ring.map((c) => c[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const s = 70 / Math.max(x1 - x0, (y1 - y0) * 1.1);
  return ring
    .map(([x, y], i) => `${i ? "L" : "M"}${(50 + (x - (x0 + x1) / 2) * s).toFixed(2)},${(50 - (y - (y0 + y1) / 2) * 1.1 * s).toFixed(2)}`)
    .join("");
}

export default function PropertyCard({ p, size = "md", priority = false }: { p: Property; size?: "md" | "lg"; priority?: boolean }) {
  const d = parcelPath(p);
  return (
    <Link
      href={`/properties/${p.slug}`}
      className="group relative block focus-visible:outline-offset-4"
      data-cursor="link"
      aria-label={`${p.title}, ${p.locality}${p.isDemo ? " (demonstration listing)" : ""}`}
    >
      <div className={`relative overflow-hidden bg-surface ${size === "lg" ? "aspect-[4/5] md:aspect-[16/11]" : "aspect-[4/5]"}`}>
        <Image
          src={p.images[0]}
          alt=""
          fill
          preload={priority}
          loading={priority ? "eager" : undefined}
          sizes={size === "lg" ? "(min-width: 768px) 60vw, 100vw" : "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"}
          className="object-cover transition-transform duration-[1.6s] ease-[var(--ease-cine)] group-hover:scale-[1.06] group-hover:-translate-y-[1.5%]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/20 to-transparent" />
        {d && (
          <svg viewBox="0 0 100 100" className="absolute inset-[18%] h-[64%] w-[64%] overflow-visible" aria-hidden>
            <path
              d={d}
              fill="rgba(185,161,124,0.06)"
              stroke="#B9A17C"
              strokeWidth="0.5"
              vectorEffect="non-scaling-stroke"
              pathLength={1}
              className="opacity-40 transition-[stroke-dashoffset,opacity] duration-[1.4s] ease-[var(--ease-cine)] [stroke-dasharray:1] [stroke-dashoffset:0.75] group-hover:opacity-100 group-hover:[stroke-dashoffset:0]"
            />
          </svg>
        )}
        <div className="absolute left-4 top-4 flex flex-wrap gap-2">
          {p.isDemo && <DemoBadge />}
          <span className="t-label rounded-full border border-bone/20 bg-ink/60 px-3 py-1 !text-[9px] text-bone/90 backdrop-blur">
            {categoryLabel[p.category]}
          </span>
        </div>
        <span
          className={`t-label absolute right-4 top-4 !text-[9px] ${p.availability === "available" ? "text-gold" : "text-mist"}`}
        >
          ● {availabilityLabel[p.availability]}
        </span>
        <div className="absolute inset-x-0 bottom-0 p-5 md:p-6">
          <p className="t-coord text-mist">{p.locality}</p>
          <h3 className={`mt-2 font-display font-light tracking-[-0.03em] ${size === "lg" ? "text-4xl md:text-5xl" : "text-2xl md:text-3xl"}`}>
            {p.title}
          </h3>
          <div className="mt-4 flex items-end justify-between gap-4 border-t hairline pt-4">
            <dl className="flex gap-6 text-sm">
              <div>
                <dt className="t-label !text-[9px] text-mist">Area</dt>
                <dd className="mt-1">{formatAcres(p.areaAcres)}</dd>
              </div>
              <div>
                <dt className="t-label !text-[9px] text-mist">Price</dt>
                <dd className="mt-1">{formatPrice(p.price)}</dd>
              </div>
            </dl>
            <span className="t-label inline-flex items-center gap-2 text-bone transition-colors group-hover:text-gold">
              View details <span className="transition-transform duration-500 group-hover:translate-x-1">→</span>
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
