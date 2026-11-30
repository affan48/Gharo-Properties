import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import SectionRenderer from "@/components/sections/SectionRenderer";
import { getPageSections, getRedirect, getSeo, getSettings } from "@/lib/content";
import { getCustomPage } from "@/lib/content/pages";
import { pageMetadata } from "@/lib/seo";

type Params = { page: string };

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { page } = await params;
  const [p, seo, s] = await Promise.all([getCustomPage(page), getSeo("page", page), getSettings()]);
  if (!p) return { title: "Page not found" };
  return pageMetadata({ title: p.title, description: s.brand.description, path: `/${page}`, seo, brand: s.brand.name });
}

/** Additional standard content pages created in Admin → Website Pages. */
export default async function CustomPage({ params }: { params: Promise<Params> }) {
  const { page } = await params;
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(page)) notFound();
  const meta = await getCustomPage(page);
  if (!meta) {
    const r = await getRedirect(`/${page}`);
    if (r) permanentRedirect(r.to);
    notFound();
  }
  const sections = (await getPageSections(page)) ?? [];
  return <SectionRenderer sections={sections} data={{}} />;
}
