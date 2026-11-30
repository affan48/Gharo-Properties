import { requirePage } from "@/lib/admin/auth";
import { PageHeader, Table } from "@/components/admin/ui";

export const metadata = { title: "Activity Logs" };

export default async function ActivityAdmin({ searchParams }: { searchParams: Promise<{ q?: string; entity?: string }> }) {
  const { db } = await requirePage("activity");
  const { q = "", entity = "" } = await searchParams;
  const s = q.trim().slice(0, 80);
  const data = await db.auditLog.findMany({
    where: { ...(s ? { OR: [{ actorEmail: { contains: s } }, { action: { contains: s } }] } : {}), ...(entity ? { entityType: entity.slice(0, 40) } : {}) },
    orderBy: { createdAt: "desc" },
    take: 300,
  });
  return (
    <>
      <PageHeader title="Activity Logs" description="Who changed what, and when. Logs are append-only for staff and readable by Super Admins." />
      <form className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Search user or action…" className="h-10 w-64 rounded-md border border-slate-300 px-3 text-sm" />
        <input name="entity" defaultValue={entity} placeholder="Entity type (e.g. property)" className="h-10 w-56 rounded-md border border-slate-300 px-3 text-sm" />
        <button className="h-10 rounded-md border border-slate-300 bg-white px-4 text-sm">Filter</button>
      </form>
      <Table head={["When", "User", "Action", "Entity", "Details"]}>
        {data.map((a) => (
          <tr key={String(a.id)}>
            <td className="whitespace-nowrap px-4 py-2 text-xs text-slate-500">{a.createdAt.toLocaleString("en-GB")}</td>
            <td className="px-4 py-2 text-xs">{a.actorEmail}</td>
            <td className="px-4 py-2 text-xs font-medium">{a.action}</td>
            <td className="px-4 py-2 text-xs">
              {a.entityType} <span className="font-mono text-slate-400">{String(a.entityId).slice(0, 12)}</span>
            </td>
            <td className="max-w-xs truncate px-4 py-2 font-mono text-[11px] text-slate-500">{a.details && Object.keys(a.details as object).length ? JSON.stringify(a.details) : ""}</td>
          </tr>
        ))}
      </Table>
    </>
  );
}
