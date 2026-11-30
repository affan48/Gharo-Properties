import "server-only";
import { unstable_cache } from "next/cache";
import { draftMode } from "next/headers";
import { db, isDatabaseConfigured } from "@/lib/db";
import { rows } from "@/lib/rows";
import { chapterSchema, navItemSchema, parseSectionContent, parseSettings, seoSchema, type Chapter, type NavItem, type Section, type SectionType, type SeoMeta, type SiteSettings } from "./schema";
import { defaultChapters, defaultLandProjects, defaultNavigation, defaultSections, defaultSeo, defaultSettings } from "./defaults";
import { properties as demoProperties } from "@/data/properties";
import { rentals as demoRentals } from "@/data/rentals";
import { services as defaultServices } from "@/data/services";
import { locations as defaultLocations } from "@/data/locations";
import roadsJson from "@/data/geo/roads.json";
import zonesJson from "@/data/geo/zones.json";
import type { GeoLocation, LandProject, Property, Rental, Service } from "@/data/types";
import { mapLandProject, mapLocation, mapProperty, mapRental, mapService } from "./mappers";

/**
 * Content loaders. Each returns published MySQL content (cached, tag-invalidated the moment an editor
 * publishes - no rebuild needed), or the built-in defaults when DATABASE_URL is not set. Database errors
 * are logged server-side and never shown to visitors. In Draft Mode (staff preview) unpublished drafts
 * are read - only after the staff session is re-verified - and never cached.
 */

export const TAGS = {
  settings: "settings",
  navigation: "navigation",
  sections: "sections",
  properties: "properties",
  rentals: "rentals",
  services: "services",
  map: "map",
  land: "land",
  seo: "seo",
} as const;

const REVALIDATE = 3600;

async function isDraft() {
  try {
    return (await draftMode()).isEnabled;
  } catch {
    return false;
  }
}

function cached<A extends unknown[], R>(key: string, tags: string[], fn: (...a: A) => Promise<R>, fallback: (...a: A) => R) {
  const run = unstable_cache(fn, [key], { tags, revalidate: REVALIDATE });
  return async (...a: A): Promise<R> => {
    if (!isDatabaseConfigured()) return fallback(...a);
    try {
      return await run(...a);
    } catch (e) {
      console.error(`[content] ${key} failed, using defaults:`, (e as Error).message);
      return fallback(...a);
    }
  };
}

/* ------------------------------ settings ------------------------------ */

const loadSettings = cached(
  "settings",
  [TAGS.settings],
  async () => {
    const [s, a, cols] = await Promise.all([
      db().siteSetting.findUnique({ where: { id: "global" } }),
      db().animationSetting.findUnique({ where: { id: "global" } }),
      db().footerColumn.findMany({ orderBy: { position: "asc" }, include: { links: { orderBy: { position: "asc" } } } }),
    ]);
    if (!s) return defaultSettings;
    const value = { ...(s.value as object), animation: a?.value ?? {} } as Record<string, unknown>;
    // footer_columns / footer_links are the source of truth for footer link columns
    if (cols.length) value.footer = { ...((value.footer as object) ?? {}), columns: cols.map((c) => ({ title: c.title, links: c.links.map((l) => ({ label: l.label, href: l.href })) })) };
    return parseSettings(value);
  },
  () => defaultSettings
);
export const getSettings = (): Promise<SiteSettings> => loadSettings();

export const getNavigation = cached(
  "navigation",
  [TAGS.navigation],
  async (): Promise<NavItem[]> => {
    const data = await db().navigationItem.findMany({ where: { menu: "header", visible: true }, orderBy: { position: "asc" } });
    if (!data.length) return defaultNavigation;
    return rows(data).map((r) => navItemSchema.parse(r));
  },
  () => defaultNavigation
);

/* ------------------------------ sections ------------------------------ */

type SectionRow = { id: string; key: string; type: string; position: number; visible: boolean; content: unknown };
const toSection = (page: string, r: SectionRow): Section => ({
  id: r.id,
  page,
  key: r.key,
  type: r.type as SectionType,
  position: r.position,
  visible: r.visible,
  content: parseSectionContent(r.content),
});

const loadSections = cached(
  "sections",
  [TAGS.sections],
  async (page: string): Promise<Section[] | null> => {
    const p = await db().page.findFirst({ where: { slug: page, status: "published", deletedAt: null }, select: { id: true } });
    if (!p) return null;
    const data = await db().pageSection.findMany({ where: { pageId: p.id, publishedAt: { not: null } }, orderBy: { position: "asc" }, select: { id: true, key: true, type: true, position: true, visible: true, content: true } });
    return data.map((r) => toSection(page, r));
  },
  (page: string) => defaultSections(page)
);

/** Visible sections for a page, ordered. Returns null when a custom page does not exist. */
export async function getPageSections(page: string): Promise<Section[] | null> {
  if (isDatabaseConfigured() && (await isDraft())) {
    // Drafts are only read for a verified staff session (the draft-mode cookie alone is not trusted).
    const { getStaff } = await import("@/lib/admin/auth");
    const staff = await getStaff().catch(() => null);
    if (staff) {
      try {
        const p = await db().page.findFirst({ where: { slug: page, deletedAt: null }, select: { id: true } });
        if (p) {
          const data = await db().pageSection.findMany({ where: { pageId: p.id }, select: { id: true, key: true, type: true, draftPosition: true, draftVisible: true, draftContent: true } });
          if (data.length)
            return data
              .map((r) => toSection(page, { id: r.id, key: r.key, type: r.type, position: r.draftPosition, visible: r.draftVisible, content: r.draftContent }))
              .filter((s) => s.visible)
              .sort((a, b) => a.position - b.position);
        }
      } catch (e) {
        console.error("[content] draft sections failed:", (e as Error).message);
      }
    }
  }
  const all = await loadSections(page);
  if (all === null) return isDatabaseConfigured() ? null : defaultSections(page);
  return all.filter((s) => s.visible);
}

/** Section lookup by key with a safe default (so a deleted/hidden section never breaks a layout). */
export function pick(sections: Section[] | null, key: string) {
  return sections?.find((s) => s.key === key) ?? null;
}

/* ------------------------------ SEO ------------------------------ */

export const getSeo = cached(
  "seo",
  [TAGS.seo],
  async (type: "page" | "property" | "rental", key: string): Promise<SeoMeta | null> => {
    const data = await db().seoMetadata.findUnique({ where: { entityType_entityKey: { entityType: type, entityKey: key } } });
    if (!data) return type === "page" ? (defaultSeo[key] ?? null) : null;
    return seoSchema.parse({
      title: data.title,
      description: data.description,
      canonical: data.canonical,
      ogTitle: data.ogTitle,
      ogDescription: data.ogDescription,
      ogImage: data.ogImage,
      noindex: data.noindex,
    });
  },
  (type: "page" | "property" | "rental", key: string) => (type === "page" ? (defaultSeo[key] ?? null) : null)
);

export const getRedirect = cached(
  "redirect",
  [TAGS.seo],
  async (from: string): Promise<{ to: string; code: number } | null> => {
    const data = await db().redirect.findUnique({ where: { fromPath: from } });
    return data ? { to: data.toPath, code: data.statusCode } : null;
  },
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  (_from: string): { to: string; code: number } | null => null
);

/* ------------------------------ listings ------------------------------ */

export const getProperties = cached(
  "properties",
  [TAGS.properties],
  async (): Promise<Property[]> => {
    const data = await db().property.findMany({ where: { status: "published", deletedAt: null }, orderBy: [{ listedOn: "desc" }, { createdAt: "desc" }], include: { images: { orderBy: { position: "asc" } } } });
    return rows(data).map(mapProperty);
  },
  () => demoProperties
);

export async function getProperty(slug: string) {
  return (await getProperties()).find((p) => p.slug === slug) ?? null;
}

export const getRentals = cached(
  "rentals",
  [TAGS.rentals],
  async (): Promise<Rental[]> => {
    const data = await db().rental.findMany({ where: { status: "published", deletedAt: null }, orderBy: { createdAt: "desc" }, include: { images: { orderBy: { position: "asc" } } } });
    return rows(data).map(mapRental);
  },
  () => demoRentals
);

export const getServices = cached(
  "services",
  [TAGS.services],
  async (): Promise<Service[]> => {
    const data = await db().service.findMany({ where: { status: "published", deletedAt: null }, orderBy: { position: "asc" } });
    return data.length ? rows(data).map(mapService) : defaultServices;
  },
  () => defaultServices
);

/* ------------------------------ map ------------------------------ */

export const getLocations = cached(
  "locations",
  [TAGS.map],
  async (): Promise<GeoLocation[]> => {
    const data = await db().mapLocation.findMany({ where: { status: "published", visible: true }, orderBy: [{ priority: "asc" }, { name: "asc" }] });
    return data.length ? rows(data).map(mapLocation) : defaultLocations;
  },
  () => defaultLocations
);

export const getChapters = cached(
  "chapters",
  [TAGS.map],
  async (): Promise<Chapter[]> => {
    const data = rows(await db().connectivityChapter.findMany({ where: { status: "published", visible: true }, orderBy: { position: "asc" } }));
    if (!data.length) return defaultChapters;
    return data.map((r) =>
      chapterSchema.parse({
        id: r.id, n: r.n, title: r.title, text: r.text, facts: r.facts, targetLng: r.target_lng, targetLat: r.target_lat, distance: r.distance,
        polar: r.polar, azimuth: r.azimuth, mobileDistance: r.mobile_distance, route: r.route, labels: r.labels, zones: r.zones,
        focusLocationId: r.focus_location_id ?? "", duration: r.duration, position: r.position,
      })
    );
  },
  () => defaultChapters
);

export interface GeoLayers {
  routes: { id: string; ref: string; name: string; status: "existing" | "under-construction" | "planned"; source: string; lines: [number, number][][] }[];
  zones: { id: string; name: string; kind: "industrial" | "port" | "energy" | "wind" | "heritage" | "agricultural"; status: string; osm: string; centroid: [number, number]; rings: [number, number][][] }[];
}
const staticLayers = (): GeoLayers => ({
  routes: roadsJson.roads.map((r) => ({ ...r, status: "existing" as const, lines: r.lines as [number, number][][] })),
  zones: zonesJson.zones.map((z) => ({ ...z, status: "existing", kind: z.kind as GeoLayers["zones"][number]["kind"], centroid: z.centroid as [number, number], rings: z.rings as [number, number][][] })),
});

export const getGeoLayers = cached(
  "geo-layers",
  [TAGS.map],
  async (): Promise<GeoLayers> => {
    const [r, z] = await Promise.all([
      db().mapRoute.findMany({ where: { status: "published", visible: true } }),
      db().mapZone.findMany({ where: { status: "published", visible: true } }),
    ]);
    if (!r.length && !z.length) return staticLayers();
    return {
      routes: r.map((x) => ({ id: x.id, ref: x.ref, name: x.name, status: x.infraStatus as GeoLayers["routes"][number]["status"], source: x.sourceUrl, lines: x.lines as [number, number][][] })),
      zones: z.map((x) => ({ id: x.id, name: x.name, kind: x.kind as GeoLayers["zones"][number]["kind"], status: x.infraStatus, osm: x.sourceUrl, centroid: (x.centroid as [number, number] | null) ?? [0, 0], rings: x.rings as [number, number][][] })),
    };
  },
  staticLayers
);

/* ------------------------------ land cutting ------------------------------ */

export const getLandProjects = cached(
  "land",
  [TAGS.land],
  async (): Promise<LandProject[]> => {
    const data = await db().landProject.findMany({ where: { status: "published" }, include: { property: { select: { slug: true } }, parcels: { orderBy: { position: "asc" } } } });
    return rows(data).map(mapLandProject);
  },
  () => defaultLandProjects
);

export async function getLandProjectForProperty(slug: string) {
  return (await getLandProjects()).find((l) => l.propertySlug === slug) ?? null;
}
