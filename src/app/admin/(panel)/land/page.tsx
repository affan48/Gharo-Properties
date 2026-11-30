import Link from "next/link";
import { requirePage } from "@/lib/admin/auth";
import { rows } from "@/lib/rows";
import { Badge, LinkButton, PageHeader, Table } from "@/components/admin/ui";
import { statusTone } from "@/components/admin/tone";

export const metadata = { title: "Land Cutting Manager" };

const prov: Record<string, string> = { illustrative: "Illustrative", "user-provided": "User-provided", "survey-provided": "Survey-provided", "independently-verified": "Independently verified" };

export default async function LandAdmin() {
  const { db } = await requirePage("land");
  const data = rows(
    await db.landProject.findMany({
      orderBy: { updatedAt: "desc" },
      select: { id: true, name: true, status: true, provenance: true, isDemo: true, property: { select: { title: true, slug: true } }, parcels: { select: { availability: true } } },
    })
  );
  return (
    <>
      <PageHeader
        title="Land Cutting Manager"
        description="Satellite land-cutting layouts shown on property pages and the homepage explorer. Plot availability changes appear on the public explorer immediately."
        actions={<LinkButton href="/admin/land/new" variant="primary">+ New land project</LinkButton>}
      />
      <Table head={["Project", "Property", "Provenance", "Plots", "Status", ""]}>
        {data.map((l) => {
          const parcels = l.parcels as { availability: string }[];
          const prop = l.property as { title: string } | null;
          return (
            <tr key={l.id}>
              <td className="px-4 py-2.5 font-medium">
                {l.name} {l.is_demo && <Badge tone="amber">Demo</Badge>}
              </td>
              <td className="px-4 py-2.5 text-xs">{prop?.title ?? "—"}</td>
              <td className="px-4 py-2.5 text-xs">{prov[l.provenance]}</td>
              <td className="px-4 py-2.5 text-xs">
                {parcels.length} · {parcels.filter((p) => p.availability === "available").length} available · {parcels.filter((p) => p.availability === "sold").length} sold
              </td>
              <td className="px-4 py-2.5">
                <Badge tone={statusTone(l.status)}>{l.status}</Badge>
              </td>
              <td className="px-4 py-2.5 text-right">
                <Link href={`/admin/land/${l.id}`} className="font-medium hover:underline">
                  Manage →
                </Link>
              </td>
            </tr>
          );
        })}
      </Table>
    </>
  );
}
