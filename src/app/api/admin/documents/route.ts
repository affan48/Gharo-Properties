import { NextResponse } from "next/server";
import { rm } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { apiStaff } from "@/lib/admin/api";
import { audit } from "@/lib/admin/audit";
import { safeName, sniff } from "@/lib/admin/media";
import { db } from "@/lib/db";
import { commitFile, newStoragePath, readHead, UploadTooLarge } from "@/lib/media/storage";
import { parseUpload } from "@/lib/media/multipart";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DOC_EXT: Record<string, string[]> = { ".pdf": ["pdf"], ".jpg": ["jpeg"], ".jpeg": ["jpeg"], ".png": ["png"], ".kml": ["text"], ".geojson": ["text"] };
const MAX = 50 * 1024 * 1024;

/**
 * POST /api/admin/documents (multipart: landProjectId | propertyId, kind?, file)
 * Private survey / title documents → UPLOAD_DIR/survey-documents or private-documents. Never public.
 */
export async function POST(req: Request) {
  const auth = await apiStaff(req, ["land", "properties"], { mutation: true });
  if ("error" in auth) return auth.error;
  const { staff } = auth;
  let parsed;
  try {
    parsed = await parseUpload(req, (_f, name) => (DOC_EXT[path.extname(name).toLowerCase()] ? MAX : null));
  } catch (e) {
    return NextResponse.json({ error: e instanceof UploadTooLarge ? "Documents can be up to 50 MB." : "Documents must be PDF, JPG, PNG, KML or GeoJSON." }, { status: 400 });
  }
  const { file, fields } = parsed;
  if (!file) return NextResponse.json({ error: "No file received." }, { status: 400 });
  const v = z.object({ landProjectId: z.string().uuid().optional(), propertyId: z.string().uuid().optional(), kind: z.enum(["survey", "title", "other"]).default("survey") }).safeParse(fields);
  const fail = async (error: string, status = 400) => {
    await rm(file.tmp, { force: true });
    return NextResponse.json({ error }, { status });
  };
  if (!v.success || (!v.data.landProjectId && !v.data.propertyId)) return fail("Choose the land project or property this document belongs to.");
  if (v.data.landProjectId && !staff.permissions.includes("land")) return fail("Not permitted.", 403);
  if (v.data.propertyId && !staff.permissions.includes("properties")) return fail("Not permitted.", 403);
  if (v.data.landProjectId && !(await db().landProject.findUnique({ where: { id: v.data.landProjectId }, select: { id: true } }))) return fail("Unknown land project.", 404);
  if (v.data.propertyId && !(await db().property.findUnique({ where: { id: v.data.propertyId }, select: { id: true } }))) return fail("Unknown property.", 404);

  const ext = path.extname(file.name).toLowerCase();
  const head = await readHead(file.tmp, 512);
  const sig = sniff(head);
  const text = head.toString("utf8").trimStart();
  const okSig = DOC_EXT[ext].includes("text") ? /^(<\?xml|<kml|\{)/i.test(text) && !/<\?php|<script/i.test(text) : !!sig && DOC_EXT[ext].includes(sig);
  if (!okSig) return fail("The file content does not match its type.");

  const folder = v.data.kind === "survey" ? "survey-documents" : "private-documents";
  const name = safeName(file.name);
  const storagePath = newStoragePath(folder, name.replace(/\.[a-z0-9]+$/, ""), ext);
  await commitFile(file.tmp, storagePath);
  const mime = { ".pdf": "application/pdf", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".kml": "application/vnd.google-earth.kml+xml", ".geojson": "application/geo+json" }[ext]!;
  const doc = await db().propertyDocument.create({
    data: { landProjectId: v.data.landProjectId ?? null, propertyId: v.data.propertyId ?? null, kind: v.data.kind, name: file.name.slice(0, 200), storagePath, mime, sizeBytes: file.size, uploadedBy: staff.id },
  });
  await audit(null, staff, "document.upload", v.data.landProjectId ? "land_project" : "property", v.data.landProjectId ?? v.data.propertyId!, { name: doc.name, size: file.size });
  return NextResponse.json({ id: doc.id, name: doc.name }, { headers: { "Cache-Control": "no-store" } });
}
