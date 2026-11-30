import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePage } from "@/lib/admin/auth";
import { Card, PageHeader } from "@/components/admin/ui";
import { PageSettingsForm, SectionList } from "@/components/admin/PageEditors";
import { row } from "@/lib/rows";
import { headlineLines, parseSectionContent, type SectionType } from "@/lib/content/schema";

export const metadata = { title: "Edit page" };

export default async function EditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { db } = await requirePage("pages");
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const found = await db.page.findFirst({ where: { id, deletedAt: null } });
  if (!found) notFound();
  const page = row(found);
  const secs = await db.pageSection.findMany({ where: { pageId: id }, select: { id: true, key: true, type: true, publishedAt: true, draftContent: true, draftVisible: true, draftPosition: true, dirty: true } });
  const rows = secs
    .map((s) => {
      const c = parseSectionContent(s.draftContent);
      return {
        id: s.id,
        key: s.key,
        type: s.type as SectionType,
        visible: s.draftVisible,
        dirty: s.dirty,
        published: !!s.publishedAt,
        position: s.draftPosition,
        headline: headlineLines(c).join(" / ") || c.eyebrow,
      };
    })
    .sort((a, b) => a.position - b.position);
  const previewPath = page.slug ? `/${page.slug}` : "/";
  return (
    <>
      <PageHeader
        title={page.title}
        description={`URL: ${previewPath}`}
        back={{ href: "/admin/pages", label: "Website Pages" }}
        actions={
          <>
            <Link href={`/admin/seo?type=page&key=${page.slug}`} className="h-10 rounded-md border border-slate-300 bg-white px-4 text-sm font-medium leading-10 hover:bg-slate-50">
              SEO
            </Link>
            <a href={previewPath} target="_blank" className="h-10 rounded-md border border-slate-300 bg-white px-4 text-sm font-medium leading-10 hover:bg-slate-50">
              View live ↗
            </a>
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <SectionList pageId={page.id} rows={rows} previewPath={previewPath} />
        <Card title="Page settings">
          <PageSettingsForm page={page as { id: string; title: string; slug: string; status: "published" | "draft"; is_system: boolean }} />
        </Card>
      </div>
    </>
  );
}
