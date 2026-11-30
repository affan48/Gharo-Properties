import Link from "next/link";
import { requirePage } from "@/lib/admin/auth";
import { rows } from "@/lib/rows";
import { Badge, LinkButton, PageHeader, Table } from "@/components/admin/ui";
import { statusTone } from "@/components/admin/tone";
import { formatPKR } from "@/lib/format";
import { AREA_UNIT_LABEL, type AreaUnit } from "@/lib/units";

export const metadata = { title: "Properties" };

export default async function PropertiesAdmin({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  const { db } = await requirePage("properties");
  const { q = "", status = "" } = await searchParams;
  const st = ["draft", "published", "archived"].includes(status) ? (status as "draft" | "published" | "archived") : undefined;
  const data = rows(
    await db.property.findMany({
      where: { deletedAt: null, ...(q ? { title: { contains: q.slice(0, 80) } } : {}), ...(st ? { status: st } : {}) },
      orderBy: { updatedAt: "desc" },
      select: { id: true, slug: true, title: true, categoryId: true, status: true, availability: true, areaValue: true, areaUnit: true, priceType: true, pricePkr: true, featured: true, isDemo: true, updatedAt: true },
    })
  );
  return (
    <>
      <PageHeader title="Properties" description="Publishing a property updates the Properties page, homepage featured section, detail page and map markers." actions={<LinkButton href="/admin/properties/new" variant="primary">+ New property</LinkButton>} />
      <form className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Search title…" className="h-10 w-64 rounded-md border border-slate-300 px-3 text-sm" />
        <select name="status" defaultValue={status} className="h-10 rounded-md border border-slate-300 px-3 text-sm">
          <option value="">All statuses</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
          <option value="archived">Archived</option>
        </select>
        <button className="h-10 rounded-md border border-slate-300 bg-white px-4 text-sm">Filter</button>
      </form>
      <Table head={["Title", "Category", "Area", "Price", "Availability", "Status", ""]}>
        {(data ?? []).map((p) => (
          <tr key={p.id}>
            <td className="px-4 py-2.5">
              <span className="font-medium">{p.title}</span> {p.featured && <Badge tone="blue">Featured</Badge>} {p.is_demo && <Badge tone="amber">Demo</Badge>}
            </td>
            <td className="px-4 py-2.5 text-xs">{p.category_id}</td>
            <td className="px-4 py-2.5 text-xs">
              {Number(p.area_value).toLocaleString("en-PK")} {AREA_UNIT_LABEL[p.area_unit as AreaUnit]}
            </td>
            <td className="px-4 py-2.5 text-xs">{p.price_type === "asking" && p.price_pkr ? formatPKR(Number(p.price_pkr)) : "On request"}</td>
            <td className="px-4 py-2.5">
              <Badge tone={statusTone(p.availability)}>{p.availability}</Badge>
            </td>
            <td className="px-4 py-2.5">
              <Badge tone={statusTone(p.status)}>{p.status}</Badge>
            </td>
            <td className="px-4 py-2.5 text-right">
              <Link href={`/admin/properties/${p.id}`} className="font-medium hover:underline">
                Edit →
              </Link>
            </td>
          </tr>
        ))}
      </Table>
      {!data?.length && <p className="mt-6 text-center text-sm text-slate-500">No properties match.</p>}
    </>
  );
}
