import Link from "next/link";
import { requirePage } from "@/lib/admin/auth";
import { rows } from "@/lib/rows";
import { can } from "@/lib/admin/permissions";
import { Card, PageHeader } from "@/components/admin/ui";
import { RedirectsManager, SeoForm } from "@/components/admin/SettingsEditors";

export const metadata = { title: "SEO Manager" };

export default async function SeoAdmin({ searchParams }: { searchParams: Promise<{ type?: string; key?: string }> }) {
  const { staff, db } = await requirePage("seo");
  const sp = await searchParams;
  const pagesAllowed = can(staff.permissions, "pages");
  const pick = { slug: true, title: true } as const;
  const [pages, props, rentals, seoRows, redirects] = await Promise.all([
    pagesAllowed ? db.page.findMany({ where: { deletedAt: null }, select: pick, orderBy: { position: "asc" } }) : Promise.resolve([] as { slug: string; title: string }[]),
    db.property.findMany({ where: { deletedAt: null }, select: pick, orderBy: { title: "asc" } }),
    db.rental.findMany({ where: { deletedAt: null }, select: pick, orderBy: { title: "asc" } }),
    db.seoMetadata.findMany(),
    db.redirect.findMany({ orderBy: { createdAt: "desc" } }).then(rows),
  ]);
  const seo = rows(seoRows);
  const type = (sp.type as "page" | "property" | "rental") ?? (pagesAllowed ? "page" : "property");
  const key = sp.key ?? (type === "page" ? "" : (props[0]?.slug ?? ""));
  const row = seo.find((s) => s.entity_type === type && s.entity_key === key);
  const has = (t: string, k: string) => {
    const r = seo.find((s) => s.entity_type === t && s.entity_key === k);
    return r && (r.title || r.description);
  };
  const groups: [string, "page" | "property" | "rental", { slug: string; title: string }[]][] = [
    ...(pagesAllowed ? ([["Pages", "page", pages]] as [string, "page", { slug: string; title: string }[]][]) : []),
    ["Properties", "property", props],
    ["Rentals", "rental", rentals],
  ];
  const label = groups.flatMap(([, t, list]) => list.map((i) => ({ t, ...i }))).find((i) => i.t === type && i.slug === key)?.title ?? (key || "Home");
  return (
    <>
      <PageHeader title="SEO Manager" description="Titles, descriptions, canonical URLs, social images and indexing for every page and listing. The sitemap, robots.txt and structured data update automatically; admin routes and unpublished content are never indexed." />
      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <Card title="Entries" className="self-start">
          {groups.map(([title, t, list]) => (
            <div key={t} className="mb-4">
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">{title}</p>
              <ul className="space-y-0.5 text-sm">
                {list.map((i) => (
                  <li key={i.slug}>
                    <Link href={`/admin/seo?type=${t}&key=${i.slug}`} className={`flex justify-between rounded px-2 py-1 ${type === t && key === i.slug ? "bg-slate-900 text-white" : "hover:bg-slate-100"}`}>
                      <span className="truncate">{i.title}</span>
                      {!has(t, i.slug) && <span className="text-[10px] opacity-70">default</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </Card>
        <div className="space-y-6">
          <Card title={`SEO — ${label}`}>
            <SeoForm
              type={type}
              entityKey={key}
              initial={{ title: row?.title ?? "", description: row?.description ?? "", canonical: row?.canonical ?? "", ogTitle: row?.og_title ?? "", ogDescription: row?.og_description ?? "", ogImage: row?.og_image ?? "", noindex: !!row?.noindex }}
            />
          </Card>
          <Card title="Redirects">
            <RedirectsManager items={redirects as never} />
          </Card>
        </div>
      </div>
    </>
  );
}
