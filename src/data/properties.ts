import type { Parcel, Property } from "./types";

/**
 * DEMONSTRATION LISTINGS — illustrative only.
 * Titles, areas, prices and parcel outlines are placeholders until real property data is supplied.
 * Replace this array with CMS/database data (same `Property` shape). Keep `isDemo: false` only for real listings.
 */

/** Builds an illustrative rectangular parcel of the given area around a point (not a survey). */
function illustrativeParcel(lng: number, lat: number, acres: number, aspect = 1.6, rotationDeg = 12): Parcel {
  const m2 = acres * 4046.8564;
  const w = Math.sqrt(m2 * aspect);
  const h = m2 / w;
  const mPerDegLat = 110_574;
  const mPerDegLng = 111_320 * Math.cos((lat * Math.PI) / 180);
  const r = (rotationDeg * Math.PI) / 180;
  const corners: [number, number][] = [
    [-w / 2, -h / 2],
    [w / 2, -h / 2],
    [w / 2, h / 2],
    [-w / 2, h / 2],
  ];
  const ring = corners.map(([x, y]) => {
    const xr = x * Math.cos(r) - y * Math.sin(r);
    const yr = x * Math.sin(r) + y * Math.cos(r);
    return [lng + xr / mPerDegLng, lat + yr / mPerDegLat] as [number, number];
  });
  ring.push(ring[0]);
  return { surveyed: false, polygon: ring };
}

const noDocs = {
  status: "not-provided" as const,
  note: "Documentation has not been supplied for this demonstration listing. Ownership, title and approvals must be independently verified before any transaction.",
};

export const properties: Property[] = [
  {
    slug: "gharo-n5-industrial-frontage",
    title: "N-5 Industrial Frontage",
    category: "industrial",
    locationId: "gharo",
    locality: "Gharo, District Thatta",
    lng: 67.598,
    lat: 24.748,
    areaAcres: 10,
    price: { type: "on-request" },
    availability: "available",
    images: ["/images/aerial/gharo.webp", "/images/aerial/corridor.webp", "/images/aerial/fields.webp"],
    summary: "A broad parcel positioned for highway-facing industrial use east of Gharo town.",
    highlights: ["Highway-oriented position", "Regular parcel geometry", "Suitable for logistics or light industry (subject to approvals)"],
    documentation: noDocs,
    parcel: illustrativeParcel(67.598, 24.748, 10, 1.8, 8),
    isDemo: true,
    featured: true,
    listedOn: "2026-11-01",
  },
  {
    slug: "dhabeji-industrial-plot",
    title: "Dhabeji Industrial Plot",
    category: "industrial",
    locationId: "dhabeji",
    locality: "Dhabeji, District Thatta",
    lng: 67.512,
    lat: 24.817,
    areaAcres: 4,
    price: { type: "asking", amountPKR: 48_000_000 },
    availability: "available",
    images: ["/images/aerial/dhabeji.webp", "/images/aerial/port-qasim.webp"],
    summary: "A compact industrial plot in the Dhabeji area, between Port Qasim and Gharo.",
    highlights: ["Between Port Qasim and Gharo", "Compact footprint", "Industrial-use enquiry"],
    documentation: noDocs,
    parcel: illustrativeParcel(67.512, 24.817, 4, 1.4, -6),
    isDemo: true,
    featured: true,
    listedOn: "2026-10-20",
  },
  {
    slug: "gharo-commercial-corner",
    title: "Gharo Commercial Corner",
    category: "commercial",
    locationId: "gharo",
    locality: "Gharo Town",
    lng: 67.586,
    lat: 24.744,
    areaAcres: 1.5,
    price: { type: "asking", amountPKR: 32_500_000 },
    availability: "available",
    images: ["/images/aerial/gharo.webp", "/images/aerial/coast.webp"],
    summary: "A corner parcel close to Gharo town, suited to roadside commercial use.",
    highlights: ["Corner position", "Close to town services", "Commercial-use enquiry"],
    documentation: noDocs,
    parcel: illustrativeParcel(67.586, 24.744, 1.5, 1.2, 20),
    isDemo: true,
    featured: true,
    listedOn: "2026-11-10",
  },
  {
    slug: "thatta-agricultural-estate",
    title: "Thatta Agricultural Estate",
    category: "agricultural",
    locationId: "thatta",
    locality: "Near Thatta",
    lng: 67.875,
    lat: 24.79,
    areaAcres: 25,
    price: { type: "on-request" },
    availability: "available",
    images: ["/images/aerial/thatta.webp", "/images/aerial/fields.webp"],
    summary: "Open agricultural land in the cultivated plains west of Thatta.",
    highlights: ["Large contiguous area", "Cultivated surroundings", "Long-horizon holding"],
    documentation: noDocs,
    parcel: illustrativeParcel(67.875, 24.79, 25, 2.2, -14),
    isDemo: true,
    featured: true,
    listedOn: "2026-09-28",
  },
  {
    slug: "gujjo-investment-land",
    title: "Gujjo Investment Land",
    category: "investment",
    locationId: "gujjo",
    locality: "Gujjo, N-5 corridor",
    lng: 67.76,
    lat: 24.752,
    areaAcres: 8,
    price: { type: "asking", amountPKR: 26_000_000 },
    availability: "available",
    images: ["/images/aerial/fields.webp", "/images/aerial/corridor.webp"],
    summary: "Land between Gharo and Thatta for buyers taking a long-term view of the corridor.",
    highlights: ["Between Gharo and Thatta", "Flexible future use (subject to approvals)", "Long-term holding"],
    documentation: noDocs,
    parcel: illustrativeParcel(67.76, 24.752, 8, 1.5, 4),
    isDemo: true,
    listedOn: "2026-10-05",
  },
  {
    slug: "port-qasim-logistics-yard",
    title: "Port Qasim Logistics Land",
    category: "industrial",
    locationId: "port-qasim",
    locality: "Bin Qasim, Karachi",
    lng: 67.385,
    lat: 24.83,
    areaAcres: 5,
    price: { type: "on-request" },
    availability: "under-offer",
    images: ["/images/aerial/port-qasim.webp", "/images/aerial/dhabeji.webp"],
    summary: "Land near the Bin Qasim industrial belt for logistics and storage enquiries.",
    highlights: ["Near the Bin Qasim industrial belt", "Logistics-oriented", "Under offer"],
    documentation: noDocs,
    parcel: illustrativeParcel(67.385, 24.83, 5, 1.3, 30),
    isDemo: true,
    listedOn: "2026-08-14",
  },
  {
    slug: "mirpur-sakro-farmland",
    title: "Mirpur Sakro Farmland",
    category: "agricultural",
    locationId: "mirpur-sakro",
    locality: "Mirpur Sakro",
    lng: 67.64,
    lat: 24.565,
    areaAcres: 40,
    price: { type: "asking", amountPKR: 60_000_000 },
    availability: "available",
    images: ["/images/aerial/coast.webp", "/images/aerial/fields.webp"],
    summary: "Extensive farmland in the plains south of Gharo.",
    highlights: ["Large holding", "Rural setting", "Agricultural use"],
    documentation: noDocs,
    parcel: illustrativeParcel(67.64, 24.565, 40, 2, -20),
    isDemo: true,
    listedOn: "2026-07-30",
  },
  {
    slug: "dhabeji-commercial-strip",
    title: "Dhabeji Commercial Strip",
    category: "commercial",
    locationId: "dhabeji",
    locality: "Dhabeji",
    lng: 67.495,
    lat: 24.808,
    areaAcres: 2,
    price: { type: "on-request" },
    availability: "sold",
    images: ["/images/aerial/dhabeji.webp", "/images/aerial/corridor.webp"],
    summary: "A narrow commercial strip close to the Dhabeji settlement.",
    highlights: ["Linear frontage", "Near Dhabeji settlement", "Sold"],
    documentation: noDocs,
    parcel: illustrativeParcel(67.495, 24.808, 2, 3, 15),
    isDemo: true,
    listedOn: "2026-06-12",
  },
];

export const getProperty = (slug: string) => properties.find((p) => p.slug === slug);
export const featuredProperties = properties.filter((p) => p.featured);
