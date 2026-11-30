import "server-only";
import path from "node:path";
import { Readable } from "node:stream";
import { fileInfo, readStream, SERVE_TYPES } from "./storage";

/** Streams a stored file with Range support (video seeking), safe content types and hardening headers. */
export async function serveFile(req: Request, rel: string, opts: { cache: string; download?: string }) {
  const info = await fileInfo(rel);
  const type = SERVE_TYPES[path.extname(rel).toLowerCase()];
  if (!info || !type) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  const etag = `"${info.size.toString(16)}-${info.mtime.getTime().toString(16)}"`;
  const headers = new Headers({
    "Content-Type": type,
    "Cache-Control": opts.cache,
    ETag: etag,
    "Last-Modified": info.mtime.toUTCString(),
    "Accept-Ranges": "bytes",
    "X-Content-Type-Options": "nosniff",
    "Cross-Origin-Resource-Policy": "same-origin",
    // even a hostile SVG cannot run script or load anything when opened directly
    "Content-Security-Policy": "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; media-src 'self'; sandbox",
  });
  if (opts.download) headers.set("Content-Disposition", `attachment; filename="${opts.download.replace(/[^\w.\- ]/g, "_")}"`);
  if (req.headers.get("if-none-match") === etag) return new Response(null, { status: 304, headers });

  const range = req.headers.get("range");
  const m = range?.match(/^bytes=(\d*)-(\d*)$/);
  if (m && (m[1] || m[2])) {
    let start = m[1] ? Number(m[1]) : info.size - Number(m[2]);
    let end = m[1] && m[2] ? Number(m[2]) : info.size - 1;
    start = Math.max(0, start);
    end = Math.min(info.size - 1, end);
    if (start > end || start >= info.size) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${info.size}` } });
    headers.set("Content-Range", `bytes ${start}-${end}/${info.size}`);
    headers.set("Content-Length", String(end - start + 1));
    return new Response(Readable.toWeb(readStream(info.full, { start, end })) as ReadableStream, { status: 206, headers });
  }
  headers.set("Content-Length", String(info.size));
  if (req.method === "HEAD") return new Response(null, { status: 200, headers });
  return new Response(Readable.toWeb(readStream(info.full)) as ReadableStream, { status: 200, headers });
}
