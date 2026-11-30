import { requirePage } from "@/lib/admin/auth";
import { Card, PageHeader } from "@/components/admin/ui";
import { GlobalSettingsForm } from "@/components/admin/SettingsEditors";
import { parseSettings } from "@/lib/content/schema";

export const metadata = { title: "Global Settings" };

export default async function SettingsAdmin() {
  const { db } = await requirePage("settings");
  const [row, locs] = await Promise.all([db.siteSetting.findUnique({ where: { id: "global" } }), db.mapLocation.findMany({ select: { id: true, name: true }, orderBy: { priority: "asc" } })]);
  const s = parseSettings(row?.value ?? {});
  return (
    <>
      <PageHeader title="Global Settings" description="Branding, contact information, appearance and map focus. Saved changes are live immediately." />
      <Card>
        <GlobalSettingsForm initial={s as unknown as Record<string, unknown>} locations={locs} />
      </Card>
    </>
  );
}
