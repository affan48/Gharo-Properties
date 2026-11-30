import "server-only";
import Busboy from "busboy";
import { Readable } from "node:stream";
import { rm } from "node:fs/promises";
import { streamToTemp, UploadTooLarge } from "./storage";

export interface ParsedUpload {
  fields: Record<string, string>;
  file: { tmp: string; size: number; name: string; mime: string } | null;
}

/**
 * Streams a single-file multipart upload to disk (no in-memory buffering of large videos).
 * `limitFor` is consulted with the fields sent BEFORE the file part and the file's name/MIME,
 * so the size cap applies while streaming.
 */
export function parseUpload(req: Request, limitFor: (fields: Record<string, string>, name: string, mime: string) => number | null): Promise<ParsedUpload> {
  return new Promise((resolve, reject) => {
    const ct = req.headers.get("content-type") ?? "";
    if (!ct.startsWith("multipart/form-data")) return reject(new Error("Expected a multipart upload"));
    if (!req.body) return reject(new Error("Empty request"));
    const bb = Busboy({ headers: { "content-type": ct }, limits: { files: 1, fields: 20, fieldSize: 4096, parts: 25 }, defParamCharset: "utf8" });
    const fields: Record<string, string> = {};
    let file: ParsedUpload["file"] = null;
    let pending: Promise<void> | null = null;
    let failed: Error | null = null;

    bb.on("field", (k, v) => {
      if (/^[a-zA-Z_]{1,40}$/.test(k)) fields[k] = v.slice(0, 1000);
    });
    bb.on("file", (_name, stream, info) => {
      const max = limitFor(fields, info.filename ?? "", info.mimeType ?? "");
      if (max === null) {
        failed = new Error("Unsupported file type");
        stream.resume();
        return;
      }
      pending = streamToTemp(stream, max)
        .then((r) => {
          file = { ...r, name: info.filename ?? "file", mime: info.mimeType ?? "" };
        })
        .catch((e) => {
          failed = e;
        });
    });
    bb.on("error", (e) => reject(e));
    bb.on("close", async () => {
      await pending;
      if (failed) {
        if (file) await rm((file as { tmp: string }).tmp, { force: true });
        return reject(failed);
      }
      resolve({ fields, file });
    });
    Readable.fromWeb(req.body as import("node:stream/web").ReadableStream).on("error", reject).pipe(bb);
  });
}

export { UploadTooLarge };
