import { isPublicPath } from "@/lib/media/storage";
import { serveFile } from "@/lib/media/serve";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Public media: GET /media/<public-folder>/… from UPLOAD_DIR.
 * Private folders (private-documents, survey-documents) and anything outside UPLOAD_DIR are never served here.
 */
async function handle(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  const rel = (path ?? []).map((p) => decodeURIComponent(p)).join("/");
  if (!isPublicPath(rel)) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  // replaced files keep their URL, so keep the cache short (the ETag makes revalidation cheap)
  return serveFile(req, rel, { cache: "public, max-age=3600" });
}

export const GET = handle;
export const HEAD = handle;
