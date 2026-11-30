import Link from "next/link";
import { requirePage } from "@/lib/admin/auth";
import { Badge, PageHeader, Table } from "@/components/admin/ui";
import { SECTION_TYPE_LABEL, type SectionType } from "@/lib/content/schema";

export const metadata = { title: "Sections Manager" };

export default async function SectionsAdmin({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  const { db } = await requirePage("sections");
  const { filter } = await searchParams;
  const data = await db.pageSection.findMany({
    where: { page: { deletedAt: null } },
    select: { id: true, key: true, type: true, publishedAt: true, draftVisible: true, draftPosition: true, dirty: true, draftUpdatedAt: true, page: { select: { id: true, slug: true, title: true, position: true } } },
  });
  const rows = data
    .map((s) => ({ id: s.id, key: s.key, type: s.type, published_at: s.publishedAt, page: s.page, d: { visible: s.draftVisible, position: s.draftPosition, dirty: s.dirty, updated_at: s.draftUpdatedAt.toISOString() } }))
    .filter((r) => (filter === "drafts" ? r.d?.dirty : true))
    .sort((a, b) => (a.page?.position ?? 0) - (b.page?.position ?? 0) || (a.d?.position ?? 0) - (b.d?.position ?? 0));
  return (
    <>
      <PageHeader
        title="Sections Manager"
        description="Every section across every page. Edit, preview and publish individually, or reorder from a page."
        actions={
          <Link href={filter === "drafts" ? "/admin/sections" : "/admin/sections?filter=drafts"} className="h-10 rounded-md border border-slate-300 bg-white px-4 text-sm font-medium leading-10 hover:bg-slate-50">
            {filter === "drafts" ? "Show all" : "Only unpublished changes"}
          </Link>
        }
      />
      <Table head={["Page", "Section", "Type", "State", "Last edited", ""]}>
        {rows.map((r) => (
          <tr key={r.id}>
            <td className="px-4 py-2.5">
              <Link href={`/admin/pages/${r.page?.id}`} className="hover:underline">
                {r.page?.title}
              </Link>
            </td>
            <td className="px-4 py-2.5 font-mono text-xs">#{r.key}</td>
            <td className="px-4 py-2.5 text-xs text-slate-600">{SECTION_TYPE_LABEL[r.type as SectionType] ?? r.type}</td>
            <td className="px-4 py-2.5">
              <span className="flex flex-wrap gap-1">
                {!r.published_at ? <Badge tone="amber">Never published</Badge> : r.d?.dirty ? <Badge tone="amber">Draft changes</Badge> : <Badge tone="green">Live</Badge>}
                {r.d && !r.d.visible && <Badge>Hidden</Badge>}
              </span>
            </td>
            <td className="px-4 py-2.5 text-xs text-slate-500">{r.d?.updated_at ? new Date(r.d.updated_at).toLocaleString("en-GB") : "—"}</td>
            <td className="px-4 py-2.5 text-right">
              <Link href={`/admin/sections/${r.id}`} className="font-medium hover:underline">
                Edit →
              </Link>
            </td>
          </tr>
        ))}
      </Table>
    </>
  );
}
