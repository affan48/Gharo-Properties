import type { MetadataRoute } from "next";
import { getProperties } from "@/lib/content";
import { listPublishedCustomPages } from "@/lib/content/pages";
import { SITE_URL } from "@/lib/seo";

/** Published pages and listings only — drafts, archived items and /admin are never included. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const [props, custom] = await Promise.all([getProperties(), listPublishedCustomPages()]);
  const pages = ["", "/about", "/properties", "/map", "/rent", "/services", "/contact"].map((p, i) => ({
    url: `${SITE_URL}${p}`,
    lastModified: now,
    changeFrequency: "weekly" as const,
    priority: i === 0 ? 1 : 0.8,
  }));
  return [
    ...pages,
    ...custom.map((c) => ({ url: `${SITE_URL}/${c.slug}`, lastModified: new Date(c.updatedAt), changeFrequency: "monthly" as const, priority: 0.6 })),
    ...props.map((p) => ({ url: `${SITE_URL}/properties/${p.slug}`, lastModified: p.listedOn ? new Date(p.listedOn) : now, changeFrequency: "monthly" as const, priority: 0.5 })),
  ];
}
