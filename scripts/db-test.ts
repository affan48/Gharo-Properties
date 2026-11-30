/**
 * Real-database CRUD test through Prisma (the same client + MariaDB driver adapter the app uses).
 *   npm run db:test
 * Creates temporary rows, verifies create/read/update/delete, transactions, cascades and SET NULL rules,
 * then removes everything it created. Never touches existing content.
 */
import { cliPrisma } from "./lib/db";

const prisma = cliPrisma();
const results: { name: string; ok: boolean }[] = [];
const check = (name: string, ok: unknown, extra = "") => {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? " — " + extra : ""}`);
};
const tag = `dbtest-${Date.now()}`;

async function main() {
  const [{ v }] = await prisma.$queryRawUnsafe<{ v: string }[]>("SELECT VERSION() AS v");
  check("connected through Prisma + MariaDB adapter", v, v);

  // ---- create / read / update / delete (property with images + category FK) ----
  const created = await prisma.property.create({
    data: {
      slug: tag, title: "DB test property", categoryId: "industrial", lat: 24.74, lng: 67.58, areaValue: 2.5, areaUnit: "acres", areaAcres: 2.5,
      highlights: ["a"], amenities: [], nearbyLocationIds: [], status: "draft", images: { create: [{ url: "/images/aerial/gharo.webp", position: 0 }] },
    },
    include: { images: true },
  });
  check("create (with nested relation)", created.id && created.images.length === 1);
  const read = await prisma.property.findUnique({ where: { slug: tag }, include: { category: true } });
  check("read (with FK join)", read?.category.id === "industrial" && Number(read.areaValue) === 2.5);
  const updated = await prisma.property.update({ where: { id: created.id }, data: { pricePkr: 98765432.1, priceType: "asking", availability: "sold" } });
  check("update (DECIMAL precision kept)", updated.pricePkr?.toString() === "98765432.1" && updated.availability === "sold");
  const json = await prisma.property.update({ where: { id: created.id }, data: { boundary: [[67.58, 24.74], [67.59, 24.74], [67.59, 24.75], [67.58, 24.74]] } });
  check("JSON column round-trip", Array.isArray(json.boundary) && (json.boundary as unknown[]).length === 4);

  // ---- FK + unique enforcement surfaced as Prisma errors ----
  let fk = "";
  try {
    await prisma.property.update({ where: { id: created.id }, data: { categoryId: "no-such-category" } });
  } catch (e) {
    fk = (e as { code?: string }).code ?? "error";
  }
  check("foreign key violation rejected", fk === "P2003", fk);
  let uq = "";
  try {
    await prisma.property.create({ data: { slug: tag, title: "dup", categoryId: "industrial", lat: 0, lng: 0, areaValue: 1, areaAcres: 1, highlights: [], amenities: [], nearbyLocationIds: [] } });
  } catch (e) {
    uq = (e as { code?: string }).code ?? "error";
  }
  check("unique violation rejected", uq === "P2002", uq);

  // ---- transaction rollback ----
  try {
    await prisma.$transaction(async (tx) => {
      await tx.property.update({ where: { id: created.id }, data: { title: "should roll back" } });
      throw new Error("boom");
    });
  } catch {}
  const after = await prisma.property.findUnique({ where: { id: created.id } });
  check("transaction rolled back on error", after?.title === "DB test property");

  // ---- cascades / SET NULL ----
  const project = await prisma.landProject.create({
    data: { slug: tag, name: "DB test project", propertyId: created.id, boundary: [], centerLng: 67.58, centerLat: 24.74, camera: {}, images: [], parcels: { create: [{ plotNumber: "T-1", ring: [] }] } },
  });
  await prisma.property.delete({ where: { id: created.id } });
  const orphanImages = await prisma.propertyImage.count({ where: { propertyId: created.id } });
  const p2 = await prisma.landProject.findUnique({ where: { id: project.id } });
  check("delete cascades to property_images", orphanImages === 0);
  check("land project survives with property_id SET NULL", p2 && p2.propertyId === null);
  await prisma.landProject.delete({ where: { id: project.id } });
  check("delete cascades to land_parcels", (await prisma.landParcel.count({ where: { projectId: project.id } })) === 0);

  // ---- enquiry + notes + assignment history ----
  const enq = await prisma.enquiry.create({ data: { name: "DB Test", email: `${tag}@example.com`, phone: "+92 300 0000000", type: "general-consultation", message: "db test", notificationStatus: "not_configured" } });
  await prisma.enquiryNote.create({ data: { enquiryId: enq.id, body: "note" } });
  await prisma.enquiryAssignment.create({ data: { enquiryId: enq.id } });
  await prisma.enquiry.delete({ where: { id: enq.id } });
  check("enquiry delete cascades to notes + assignments", (await prisma.enquiryNote.count({ where: { enquiryId: enq.id } })) + (await prisma.enquiryAssignment.count({ where: { enquiryId: enq.id } })) === 0);

  // ---- RBAC data ----
  const perms = await prisma.rolePermission.findMany({ where: { roleId: "enquiry_manager" } });
  check("role_permissions seeded (enquiry_manager → dashboard, enquiries)", perms.map((p) => p.permissionId).sort().join(",") === "dashboard,enquiries");
  const sa = await prisma.rolePermission.count({ where: { roleId: "super_admin" } });
  check("super_admin holds all 17 permissions", sa === 17, String(sa));
}

main()
  .catch((e) => check("db test completed", false, (e as Error).message))
  .finally(async () => {
    await prisma.property.deleteMany({ where: { slug: tag } }).catch(() => {});
    await prisma.landProject.deleteMany({ where: { slug: tag } }).catch(() => {});
    await prisma.$disconnect();
    const failed = results.filter((r) => !r.ok).length;
    console.log(`\n${results.length - failed}/${results.length} passed`);
    process.exit(failed ? 1 : 0);
  });
