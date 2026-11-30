import "server-only";
import { unstable_cache } from "next/cache";
import { db, isDatabaseConfigured } from "@/lib/db";
import { SYSTEM_PAGES } from "./defaults";

const SYSTEM = new Set<string>(SYSTEM_PAGES.map((p) => p.slug));

const load = unstable_cache(
  async (): Promise<{ slug: string; title: string; updatedAt: string }[]> => {
    const data = await db().page.findMany({ where: { status: "published", isSystem: false, deletedAt: null }, select: { slug: true, title: true, updatedAt: true } });
    return data.filter((p) => !SYSTEM.has(p.slug)).map((p) => ({ slug: p.slug, title: p.title, updatedAt: p.updatedAt.toISOString() }));
  },
  ["custom-pages"],
  { tags: ["sections"], revalidate: 3600 }
);

/** Admin-created (non-system) published pages, served at /[slug]. */
export async function listPublishedCustomPages() {
  if (!isDatabaseConfigured()) return [];
  try {
    return await load();
  } catch (e) {
    console.error("[content] custom pages failed:", (e as Error).message);
    return [];
  }
}

export async function getCustomPage(slug: string) {
  return (await listPublishedCustomPages()).find((p) => p.slug === slug) ?? null;
}
