import { apiStaff } from "@/lib/admin/api";
import { audit } from "@/lib/admin/audit";
import { db } from "@/lib/db";
import { serveFile } from "@/lib/media/serve";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/admin/documents/:id — private document download, only for staff with land/property permission. */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const auth = await apiStaff(req, ["land", "properties"]);
  if ("error" in auth) return auth.error;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response("Not found", { status: 404 });
  const doc = await db().propertyDocument.findUnique({ where: { id } });
  if (!doc) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  const need = doc.landProjectId ? "land" : "properties";
  if (!auth.staff.permissions.includes(need)) return new Response("Forbidden", { status: 403, headers: { "Cache-Control": "no-store" } });
  await audit(null, auth.staff, "document.download", "document", doc.id, { name: doc.name });
  return serveFile(req, doc.storagePath, { cache: "private, no-store", download: doc.name });
}
