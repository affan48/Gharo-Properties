import type { Metadata } from "next";
import { draftMode } from "next/headers";
import { notFound, permanentRedirect } from "next/navigation";
import SectionRenderer from "@/components/sections/SectionRenderer";
import { getPageSections, getRedirect, getSeo, getSettings } from "@/lib/content";
import { getCustomPage, getDraftPageForStaff, getLegalLinks } from "@/lib/content/pages";
import { pageMetadata } from "@/lib/seo";

type Params = { page: string };
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

async function resolvePage(slug: string) {
  const live = await getCustomPage(slug);
  if (live) return live;
  // unpublished pages are only reachable by signed-in staff in preview mode
  if ((await draftMode()).isEnabled) return getDraftPageForStaff(slug);
  return null;
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { page } = await params;
  if (!SLUG.test(page)) return { title: "Page not found" };
  const [p, seo, s] = await Promise.all([resolvePage(page), getSeo("page", page), getSettings()]);
  if (!p) return { title: "Page not found" };
  return pageMetadata({ title: p.title, description: seo?.description || s.brand.description, path: `/${page}`, seo, brand: s.brand.name });
}

/** Additional content pages and legal/policy pages created in Admin. */
export default async function CustomPage({ params }: { params: Promise<Params> }) {
  const { page } = await params;
  if (!SLUG.test(page)) notFound();
  const meta = await resolvePage(page);
  if (!meta) {
    const r = await getRedirect(`/${page}`);
    if (r) permanentRedirect(r.to);
    notFound();
  }
  const [sections, settings, legalLinks] = await Promise.all([getPageSections(page), getSettings(), meta.kind === "policy" ? getLegalLinks() : Promise.resolve([])]);
  return (
    <SectionRenderer
      sections={sections ?? []}
      data={{ policy: { contact: settings.contact, brandName: settings.brand.name, legalLinks, currentPath: `/${page}` } }}
    />
  );
}
