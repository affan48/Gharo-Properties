import { notFound } from "next/navigation";
import { requirePage } from "@/lib/admin/auth";
import { Card, PageHeader } from "@/components/admin/ui";
import { RevisionList, SectionEditor } from "@/components/admin/PageEditors";
import { PolicySettings } from "@/components/admin/PolicyEditors";
import { SeoForm } from "@/components/admin/SettingsEditors";
import { parseSectionContent } from "@/lib/content/schema";

export const metadata = { title: "Edit policy" };

export default async function EditPolicy({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { db } = await requirePage("pages");
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const p = await db.page.findFirst({ where: { id, kind: "policy", deletedAt: null }, include: { sections: { orderBy: { position: "asc" } } } });
  if (!p) notFound();
  const section = p.sections.find((s) => s.type === "policy") ?? p.sections[0];
  const [revs, seo] = await Promise.all([
    section ? db.sectionRevision.findMany({ where: { sectionId: section.id }, orderBy: { createdAt: "desc" }, take: 20, include: { author: { select: { email: true, fullName: true } } } }) : Promise.resolve([]),
    db.seoMetadata.findUnique({ where: { entityType_entityKey: { entityType: "page", entityKey: p.slug } } }),
  ]);
  const row = { id: p.id, title: p.title, slug: p.slug, status: p.status, footerLabel: p.footerLabel, showInFooter: p.showInFooter, dirty: p.sections.some((s) => s.dirty), updatedAt: p.updatedAt.toISOString() };
  return (
    <>
      <PageHeader
        title={p.title}
        description={`/${p.slug}`}
        back={{ href: "/admin/policies", label: "Policies & Legal Pages" }}
        actions={
          p.status === "published" ? (
            <a href={`/${p.slug}`} target="_blank" className="h-10 rounded-md border border-slate-300 bg-white px-4 text-sm font-medium leading-10 hover:bg-slate-50">
              View live ↗
            </a>
          ) : undefined
        }
      />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          {section ? <SectionEditor id={section.id} type="policy" content={parseSectionContent(section.draftContent)} previewPath={`/${p.slug}`} /> : <Card>This policy has no content section.</Card>}
          <Card title="Revision history">
            <RevisionList revisions={revs.map((r) => ({ id: r.id, created_at: r.createdAt.toISOString(), note: r.note, author: r.author?.fullName || r.author?.email || "" }))} />
          </Card>
        </div>
        <div className="space-y-6">
          <Card title="Page & footer">
            <PolicySettings policy={row} />
          </Card>
          <Card title="SEO">
            <SeoForm
              type="page"
              entityKey={p.slug}
              initial={{ title: seo?.title ?? "", description: seo?.description ?? "", canonical: seo?.canonical ?? "", ogTitle: seo?.ogTitle ?? "", ogDescription: seo?.ogDescription ?? "", ogImage: seo?.ogImage ?? "", noindex: !!seo?.noindex }}
            />
          </Card>
        </div>
      </div>
    </>
  );
}
