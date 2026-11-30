import { notFound } from "next/navigation";
import { requirePage } from "@/lib/admin/auth";
import { row, rows } from "@/lib/rows";
import { Card, PageHeader } from "@/components/admin/ui";
import { LandProjectForm, ParcelManager } from "@/components/admin/ListingEditors";

export const metadata = { title: "Land project" };

export default async function EditLand({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { db } = await requirePage("land");
  if (id !== "new" && !/^[0-9a-f-]{36}$/.test(id)) notFound();
  const properties = await db.property.findMany({ where: { deletedAt: null }, select: { id: true, title: true, slug: true }, orderBy: { title: "asc" } });
  let initial: Record<string, unknown> = { name: "", slug: "", property_id: "", status: "draft", provenance: "illustrative", is_demo: false, boundary: null, camera: { zoom: 15.5, pitch: 45, bearing: 0 }, images: [] };
  let parcels: ({ id: string; plot_number: string; availability: string; area_sqm: number; ring: [number, number][] } & Record<string, unknown>)[] = [];
  let docs: { id: string; name: string; created_at: string }[] = [];
  let center: [number, number] = [67.581, 24.7409];
  let propertySlug = "";
  if (id !== "new") {
    const found = await db.landProject.findUnique({ where: { id } });
    if (!found) notFound();
    const lp = row(found);
    initial = { ...initial, ...lp, property_id: lp.property_id ?? "" };
    center = [lp.center_lng, lp.center_lat];
    propertySlug = properties.find((p) => p.id === lp.property_id)?.slug ?? "";
    parcels = rows(await db.landParcel.findMany({ where: { projectId: id }, orderBy: [{ position: "asc" }, { plotNumber: "asc" }] })) as typeof parcels;
    docs = (await db.propertyDocument.findMany({ where: { landProjectId: id }, orderBy: { createdAt: "desc" }, select: { id: true, name: true, createdAt: true } })).map((d) => ({ id: d.id, name: d.name, created_at: d.createdAt.toISOString() }));
  }
  return (
    <>
      <PageHeader
        title={id === "new" ? "New land project" : String(initial.name)}
        back={{ href: "/admin/land", label: "Land Cutting Manager" }}
        actions={propertySlug ? <a href={`/properties/${propertySlug}#x3d-h`} target="_blank" className="h-10 rounded-md border border-slate-300 bg-white px-4 text-sm font-medium leading-10 hover:bg-slate-50">Preview on property page ↗</a> : undefined}
      />
      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Project">
          <LandProjectForm id={id === "new" ? null : id} initial={initial} properties={properties} />
        </Card>
        {id !== "new" ? <ParcelManager projectId={id} parcels={parcels} center={center} docs={docs} /> : <Card title="Plots">Save the project first, then add or import plots.</Card>}
      </div>
    </>
  );
}
