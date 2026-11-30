import { requirePage } from "@/lib/admin/auth";
import { Card, PageHeader } from "@/components/admin/ui";
import { HeaderFooterForm } from "@/components/admin/SettingsEditors";
import { parseSettings } from "@/lib/content/schema";

export const metadata = { title: "Header & Footer" };

export default async function HeaderFooterAdmin() {
  const { db } = await requirePage("header_footer");
  const [row, cols] = await Promise.all([
    db.siteSetting.findUnique({ where: { id: "global" } }),
    db.footerColumn.findMany({ orderBy: { position: "asc" }, include: { links: { orderBy: { position: "asc" } } } }),
  ]);
  const value = { ...((row?.value as object) ?? {}) } as Record<string, unknown>;
  if (cols.length) value.footer = { ...((value.footer as object) ?? {}), columns: cols.map((c) => ({ title: c.title, links: c.links.map((l) => ({ label: l.label, href: l.href })) })) };
  const s = parseSettings(value);
  return (
    <>
      <PageHeader title="Header & Footer" description="Header call to action, footer text, columns and social links. Menu items are managed in Navigation." />
      <Card>
        <HeaderFooterForm initial={{ header: s.header, footer: s.footer, social: s.social }} />
      </Card>
    </>
  );
}
