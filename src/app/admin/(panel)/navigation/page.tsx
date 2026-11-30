import { requirePage } from "@/lib/admin/auth";
import { Card, PageHeader } from "@/components/admin/ui";
import { NavigationForm } from "@/components/admin/SettingsEditors";

export const metadata = { title: "Navigation" };

export default async function NavigationAdmin() {
  const { db } = await requirePage("navigation");
  const data = await db.navigationItem.findMany({ where: { menu: "header" }, orderBy: { position: "asc" }, select: { label: true, href: true, image: true, visible: true } });
  return (
    <>
      <PageHeader title="Navigation" description="Main menu labels, URLs, order, visibility and the image previews shown in the full-screen menu." />
      <Card>
        <NavigationForm initial={data} />
      </Card>
    </>
  );
}
