import "server-only";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, open, rename, rm, stat } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { Readable } from "node:stream";

/**
 * Local filesystem media storage (cPanel-friendly: a folder inside the account, ideally outside public_html).
 *
 *   UPLOAD_DIR/
 *     images/ videos/ properties/ rentals/ banners/ logos/ models/ thumbnails/   → served publicly via /media/…
 *     private-documents/ survey-documents/                                       → NEVER publicly routable
 *     .tmp/                                                                      → in-flight uploads
 */
export const PUBLIC_FOLDERS = ["images", "videos", "properties", "rentals", "banners", "logos", "models", "thumbnails"] as const;
export const PRIVATE_FOLDERS = ["private-documents", "survey-documents"] as const;
export type PublicFolder = (typeof PUBLIC_FOLDERS)[number];
export type PrivateFolder = (typeof PRIVATE_FOLDERS)[number];

export function uploadRoot() {
  // runtime-configured location: excluded from build-time file tracing
  return path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.UPLOAD_DIR || "./storage/uploads");
}

const SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]{0,150}$/;

/** Resolves a storage-relative path, rejecting traversal, absolute paths, hidden files and odd characters. */
export function resolveSafe(rel: string): string | null {
  if (!rel || rel.length > 400 || rel.includes("\0") || rel.includes("\\")) return null;
  const parts = rel.split("/");
  if (parts.some((p) => !SEGMENT.test(p) || p === "." || p === ".." || p.includes(".."))) return null;
  const root = uploadRoot();
  const full = path.resolve(/*turbopackIgnore: true*/ root, ...parts);
  if (!full.startsWith(root + path.sep)) return null;
  return full;
}

export const isPublicPath = (rel: string) => (PUBLIC_FOLDERS as readonly string[]).includes(rel.split("/")[0]);
export const publicUrl = (rel: string) => `/media/${rel}`;

/** Path for a new file: <folder>/<YYYY-MM>/<random>-<safe-name>.<ext> */
export function newStoragePath(folder: PublicFolder | PrivateFolder, safeBase: string, ext: string) {
  const month = new Date().toISOString().slice(0, 7);
  return `${folder}/${month}/${randomUUID().slice(0, 8)}-${safeBase}${ext}`;
}

export class UploadTooLarge extends Error {}

/** Streams an upload to a temp file without buffering it in memory. Enforces maxBytes while streaming. */
export async function streamToTemp(src: Readable, maxBytes: number): Promise<{ tmp: string; size: number }> {
  const dir = path.join(uploadRoot(), ".tmp");
  await mkdir(dir, { recursive: true });
  const tmp = path.join(dir, `${randomUUID()}.part`);
  let size = 0;
  await new Promise<void>((resolve, reject) => {
    const out = createWriteStream(tmp, { flags: "wx", mode: 0o640 });
    const fail = (e: Error) => {
      src.unpipe(out);
      src.resume();
      out.destroy();
      reject(e);
    };
    src.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > maxBytes) fail(new UploadTooLarge("File exceeds the size limit"));
    });
    src.on("limit", () => fail(new UploadTooLarge("File exceeds the size limit")));
    src.on("error", fail);
    out.on("error", fail);
    out.on("finish", () => resolve());
    src.pipe(out);
  }).catch(async (e) => {
    await rm(tmp, { force: true });
    throw e;
  });
  return { tmp, size };
}

export async function readHead(file: string, n = 64) {
  const fh = await open(file, "r");
  try {
    const buf = Buffer.alloc(n);
    const { bytesRead } = await fh.read(buf, 0, n, 0);
    return buf.subarray(0, bytesRead);
  } finally {
    await fh.close();
  }
}

/** Moves a finished temp file into place (atomic rename on the same volume). */
export async function commitFile(tmp: string, rel: string) {
  const full = resolveSafe(rel);
  if (!full) throw new Error("Invalid storage path");
  await mkdir(path.dirname(full), { recursive: true });
  await rename(tmp, full);
  return full;
}

export async function removeFile(rel: string) {
  const full = resolveSafe(rel);
  if (full) await rm(full, { force: true }).catch(() => {});
}
export const removePrivateFile = removeFile;

export async function fileInfo(rel: string) {
  const full = resolveSafe(rel);
  if (!full) return null;
  try {
    const s = await stat(/*turbopackIgnore: true*/ full);
    return s.isFile() ? { full, size: s.size, mtime: s.mtime } : null;
  } catch {
    return null;
  }
}

export function readStream(full: string, range?: { start: number; end: number }) {
  return createReadStream(full, range);
}

/** Content types for every extension the storage layer will ever serve (anything else → 404). */
export const SERVE_TYPES: Record<string, string> = {
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".avif": "image/avif",
  ".svg": "image/svg+xml",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".glb": "model/gltf-binary",
  ".pdf": "application/pdf",
  ".kml": "application/vnd.google-earth.kml+xml",
  ".geojson": "application/geo+json",
};

export const sizeLimitMb = (name: "MAX_IMAGE_UPLOAD_MB" | "MAX_VIDEO_UPLOAD_MB", def: number) => {
  const n = Number(process.env[name]);
  return (Number.isFinite(n) && n > 0 ? Math.min(n, 2048) : def) * 1024 * 1024;
};
