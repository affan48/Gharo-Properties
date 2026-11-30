import { requirePage } from "@/lib/admin/auth";
import { rows } from "@/lib/rows";
import { Card, PageHeader } from "@/components/admin/ui";
import { LayerTable } from "@/components/admin/MapEditors";

export const metadata = { title: "Routes & zones" };

export default async function LayersAdmin() {
  const { db } = await requirePage("map");
  const [routes, zones] = await Promise.all([
    db.mapRoute.findMany({ orderBy: { name: "asc" }, select: { id: true, ref: true, name: true, infraStatus: true, sourceUrl: true, visible: true, status: true } }).then(rows),
    db.mapZone.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, kind: true, infraStatus: true, sourceUrl: true, visible: true, status: true } }).then(rows),
  ]);
  return (
    <>
      <PageHeader
        title="Routes & zones"
        description="Highway routes, industrial, port, wind-energy and agricultural zones. Existing infrastructure renders solid; planned or under-construction layers render dashed and require an official source."
        back={{ href: "/admin/map", label: "Map & Locations" }}
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Routes">
          <LayerTable kind="route" layers={routes as never} />
        </Card>
        <Card title="Zones">
          <LayerTable kind="zone" layers={zones as never} />
        </Card>
      </div>
    </>
  );
}
