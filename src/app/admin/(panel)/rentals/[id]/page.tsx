import { notFound } from "next/navigation";
import { requirePage } from "@/lib/admin/auth";
import { row } from "@/lib/rows";
import { Card, PageHeader } from "@/components/admin/ui";
import { RentalForm } from "@/components/admin/ListingEditors";

export const metadata = { title: "Edit rental" };

export default async function EditRental({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { db } = await requirePage("rentals");
  if (id !== "new" && !/^[0-9a-f-]{36}$/.test(id)) notFound();
  const locations = await db.mapLocation.findMany({ select: { id: true, name: true }, orderBy: [{ priority: "asc" }, { name: "asc" }] });
  let initial: Record<string, unknown> = {
    title: "", slug: "", category: "industrial", status: "draft", property_status: "available", is_demo: false, location_id: "gharo", locality: "",
    lat: null, lng: null, area_label: "", area_sqft: 0, rent_type: "amount", rent_pkr: null, rent_term: "monthly", deposit: "", available_from: "",
    lease_terms: "", description: "", facilities: [], images: [],
  };
  if (id !== "new") {
    const found = await db.rental.findFirst({ where: { id, deletedAt: null }, include: { images: { orderBy: { position: "asc" } } } });
    if (!found) notFound();
    const data = row(found);
    const imgs = (data.images as { url: string }[]).map((i) => i.url);
    initial = { ...initial, ...data, location_id: data.location_id ?? "", available_from: data.available_from ?? "", images: imgs.length ? imgs : data.image ? [data.image] : [] };
  }
  return (
    <>
      <PageHeader title={id === "new" ? "New rental" : String(initial.title)} back={{ href: "/admin/rentals", label: "Rental Listings" }} />
      <Card>
        <RentalForm id={id === "new" ? null : id} initial={initial} locations={locations} />
      </Card>
    </>
  );
}
