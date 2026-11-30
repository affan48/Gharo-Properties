import type { Metadata } from "next";
import SectionRenderer from "@/components/sections/SectionRenderer";
import ServiceChapters from "@/components/services/ServiceChapters";
import { getPageSections, getServices, getSeo, getSettings } from "@/lib/content";
import { defaultSeo } from "@/lib/content/defaults";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const [seo, s] = await Promise.all([getSeo("page", "services"), getSettings()]);
  return pageMetadata({ title: defaultSeo.services.title, description: defaultSeo.services.description, path: "/services", seo, brand: s.brand.name });
}

export default async function ServicesPage() {
  const [sections, services] = await Promise.all([getPageSections("services"), getServices()]);
  return (
    <SectionRenderer
      sections={sections ?? []}
      data={{
        pageNumber: "06",
        heroChildren: (
          <ol className="space-y-1 text-sm">
            {services.map((s) => (
              <li key={s.slug}>
                <a href={`#${s.slug}`} className="group flex gap-3 text-bone/80 hover:text-gold" data-cursor="link">
                  <span className="t-coord pt-0.5 text-mist group-hover:text-gold">{s.number}</span>
                  {s.title}
                </a>
              </li>
            ))}
          </ol>
        ),
        slots: { serviceChapters: <ServiceChapters services={services} /> },
      }}
    />
  );
}
