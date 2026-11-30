import { notFound } from "next/navigation";
import { requirePage } from "@/lib/admin/auth";
import { Card, PageHeader } from "@/components/admin/ui";
import { RevisionList, SectionEditor } from "@/components/admin/PageEditors";
import { parseSectionContent, SECTION_TYPE_LABEL, type SectionType } from "@/lib/content/schema";

export const metadata = { title: "Edit section" };

export default async function EditSection({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { db } = await requirePage("sections");
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const found = await db.pageSection.findUnique({ where: { id }, include: { page: { select: { slug: true, title: true } } } });
  if (!found) notFound();
  const s = { id: found.id, key: found.key, type: found.type, page_id: found.pageId, published_at: found.publishedAt };
  const page = found.page;
  const draft = { content: found.draftContent, dirty: found.dirty };
  const revs = await db.sectionRevision.findMany({ where: { sectionId: id }, orderBy: { createdAt: "desc" }, take: 20, include: { author: { select: { email: true, fullName: true } } } });
  const type = s.type as SectionType;
  return (
    <>
      <PageHeader
        title={`${SECTION_TYPE_LABEL[type] ?? type}`}
        description={`${page.title} · #${s.key} · ${draft?.dirty ? "has unpublished draft changes" : s.published_at ? "published" : "never published"}`}
        back={{ href: `/admin/pages/${s.page_id}`, label: page.title }}
      />
      <SectionEditor id={s.id} type={type} content={parseSectionContent(draft?.content)} previewPath={page.slug ? `/${page.slug}` : "/"} />
      <Card title="Revision history" className="mt-6">
        <RevisionList
          revisions={revs.map((r) => ({ id: r.id, created_at: r.createdAt.toISOString(), note: r.note, author: r.author?.fullName || r.author?.email || "" }))}
        />
      </Card>
    </>
  );
}
