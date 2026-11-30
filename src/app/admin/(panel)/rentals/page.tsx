import Link from "next/link";
import { requirePage } from "@/lib/admin/auth";
import { rows } from "@/lib/rows";
import { Badge, LinkButton, PageHeader, Table } from "@/components/admin/ui";
import { statusTone } from "@/components/admin/tone";
import { formatPKR } from "@/lib/format";

export const metadata = { title: "Rental Listings" };

export default async function RentalsAdmin() {
  const { db } = await requirePage("rentals");
  const data = rows(
    await db.rental.findMany({
      where: { deletedAt: null },
      orderBy: { updatedAt: "desc" },
      select: { id: true, title: true, category: true, status: true, propertyStatus: true, rentType: true, rentPkr: true, rentTerm: true, isDemo: true, updatedAt: true },
    })
  );
  return (
    <>
      <PageHeader title="Rental Listings" description="The Rent page shows published rentals only." actions={<LinkButton href="/admin/rentals/new" variant="primary">+ New rental</LinkButton>} />
      <Table head={["Title", "Category", "Rent", "Property status", "Status", ""]}>
        {data.map((r) => (
          <tr key={r.id}>
            <td className="px-4 py-2.5 font-medium">
              {r.title} {r.is_demo && <Badge tone="amber">Demo</Badge>}
            </td>
            <td className="px-4 py-2.5 text-xs">{r.category}</td>
            <td className="px-4 py-2.5 text-xs">{r.rent_type === "amount" && r.rent_pkr ? `${formatPKR(Number(r.rent_pkr))} / ${r.rent_term === "monthly" ? "mo" : "yr"}` : "On request"}</td>
            <td className="px-4 py-2.5 text-xs">{r.property_status}</td>
            <td className="px-4 py-2.5">
              <Badge tone={statusTone(r.status)}>{r.status}</Badge>
            </td>
            <td className="px-4 py-2.5 text-right">
              <Link href={`/admin/rentals/${r.id}`} className="font-medium hover:underline">
                Edit →
              </Link>
            </td>
          </tr>
        ))}
      </Table>
    </>
  );
}
