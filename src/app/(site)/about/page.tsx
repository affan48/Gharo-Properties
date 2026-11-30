import type { Metadata } from "next";
import SectionRenderer from "@/components/sections/SectionRenderer";
import { getPageSections, getSeo, getSettings } from "@/lib/content";
import { defaultSeo } from "@/lib/content/defaults";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const [seo, s] = await Promise.all([getSeo("page", "about"), getSettings()]);
  return pageMetadata({ title: defaultSeo.about.title, description: defaultSeo.about.description, path: "/about", seo, brand: s.brand.name });
}

export default async function AboutPage() {
  const sections = (await getPageSections("about")) ?? [];
  return <SectionRenderer sections={sections} data={{ pageNumber: "02" }} />;
}
