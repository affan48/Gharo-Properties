import Link from "next/link";
import { requirePage } from "@/lib/admin/auth";
import { Badge, PageHeader, Table } from "@/components/admin/ui";
import { statusTone } from "@/components/admin/tone";
import { CreatePageForm } from "@/components/admin/PageEditors";

export const metadata = { title: "Website Pages" };

export default async function PagesAdmin() {
  const { db } = await requirePage("pages");
  const pages = await db.page.findMany({ where: { deletedAt: null, kind: "standard" }, orderBy: [{ position: "asc" }, { createdAt: "asc" }], include: { sections: { select: { id: true, dirty: true } } } });
  return (
    <>
      <PageHeader title="Website Pages" description="The seven core pages plus any additional content pages. Each page’s sections are edited, previewed and published independently. Legal pages are managed in Policies & Legal Pages." />
      <Table head={["Page", "URL", "Status", "Sections", "Unpublished", ""]}>
        {pages.map((p) => {
          const secs = p.sections;
          const dirty = secs.filter((s) => s.dirty).length;
          return (
            <tr key={p.id}>
              <td className="px-4 py-3 font-medium">
                {p.title} {p.isSystem && <span className="ml-1 text-[11px] text-slate-400">core</span>}
              </td>
              <td className="px-4 py-3 font-mono text-xs text-slate-500">/{p.slug}</td>
              <td className="px-4 py-3">
                <Badge tone={statusTone(p.status)}>{p.status}</Badge>
              </td>
              <td className="px-4 py-3">{secs.length}</td>
              <td className="px-4 py-3">{dirty ? <Badge tone="amber">{dirty} draft change{dirty > 1 ? "s" : ""}</Badge> : <span className="text-xs text-slate-400">—</span>}</td>
              <td className="px-4 py-3 text-right">
                <Link href={`/admin/pages/${p.id}`} className="text-sm font-medium text-slate-900 hover:underline">
                  Edit →
                </Link>
              </td>
            </tr>
          );
        })}
      </Table>
      <div className="mt-6 max-w-xl">
        <CreatePageForm />
      </div>
    </>
  );
}
