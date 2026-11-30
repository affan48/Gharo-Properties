import Link from "next/link";
import { requirePage } from "@/lib/admin/auth";
import { rows } from "@/lib/rows";
import { Card, PageHeader } from "@/components/admin/ui";
import { ServiceForm, ServiceOrder } from "@/components/admin/SettingsEditors";

export const metadata = { title: "Services" };

export default async function ServicesAdmin({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  const { db } = await requirePage("services");
  const { edit } = await searchParams;
  const data = rows(await db.service.findMany({ where: { deletedAt: null }, orderBy: { position: "asc" } }));
  const current = edit && edit !== "new" ? data.find((s) => s.id === edit) : null;
  const blank = { number: String(data.length + 1).padStart(2, "0"), title: "", slug: "", status: "draft", short: "", description: "", points: [], image: "" };
  return (
    <>
      <PageHeader
        title="Services"
        description="Shown on the homepage services section and the Services page chapters."
        actions={
          <Link href="/admin/services?edit=new" className="h-10 rounded-md bg-slate-900 px-4 text-sm font-medium leading-10 text-white hover:bg-slate-700">
            + New service
          </Link>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <Card title="Order">
          <ServiceOrder items={data.map((s) => ({ id: s.id, title: s.title, number: s.number, status: s.status }))} />
        </Card>
        {(current || edit === "new") && (
          <Card title={current ? `Edit: ${current.title}` : "New service"}>
            <ServiceForm key={edit} id={current?.id ?? null} initial={current ?? blank} />
          </Card>
        )}
        {!current && edit !== "new" && <Card title="Select a service to edit">Choose a service from the list, or create a new one.</Card>}
      </div>
    </>
  );
}
