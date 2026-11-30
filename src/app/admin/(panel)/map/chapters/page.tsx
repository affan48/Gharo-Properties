import { requirePage } from "@/lib/admin/auth";
import { rows } from "@/lib/rows";
import { Card, PageHeader } from "@/components/admin/ui";
import { ChaptersEditor } from "@/components/admin/MapEditors";

export const metadata = { title: "Connectivity chapters" };

export default async function ChaptersAdmin() {
  const { db } = await requirePage("map");
  const [chapters, locs] = await Promise.all([db.connectivityChapter.findMany({ orderBy: { position: "asc" } }), db.mapLocation.findMany({ select: { id: true }, orderBy: { priority: "asc" } })]);
  const initial = rows(chapters).map((c) => ({ ...c, focus_location_id: c.focus_location_id ?? "" }));
  return (
    <>
      <PageHeader
        title="Connectivity chapters"
        description="The homepage's scroll-driven Gharo story. Camera targets, distances, tilt, rotation, visible labels and facts are all editable. Saving publishes immediately."
        back={{ href: "/admin/map", label: "Map & Locations" }}
        actions={
          <a href="/#connectivity" target="_blank" className="h-10 rounded-md border border-slate-300 bg-white px-4 text-sm font-medium leading-10 hover:bg-slate-50">
            View on homepage ↗
          </a>
        }
      />
      <Card>
        <ChaptersEditor initial={initial} locationIds={locs.map((l) => l.id)} />
      </Card>
    </>
  );
}
