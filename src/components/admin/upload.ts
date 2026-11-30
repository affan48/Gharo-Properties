"use client";

export interface MediaItem {
  id: string;
  path: string;
  url: string;
  kind: "image" | "svg" | "video" | "model" | "document";
  folder?: string;
  mime: string;
  size_bytes: number;
  width: number | null;
  height: number | null;
  variants: Record<string, string>;
  title: string;
  alt: string;
  category: string;
  version?: number;
  references?: number;
  created_at: string;
}

const mimeOf = (f: File) => f.type || (f.name.toLowerCase().endsWith(".glb") ? "model/gltf-binary" : f.name.toLowerCase().endsWith(".svg") ? "image/svg+xml" : "application/octet-stream");
const csrf = () => document.getElementById("gp-csrf")?.dataset.token ?? "";

/** Multipart upload with progress (XHR), streamed to the server's UPLOAD_DIR. Metadata fields go before the file. */
function send<T>(url: string, fields: Record<string, string>, file: File, onProgress?: (pct: number) => void): Promise<T> {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.append(k, v);
  fd.append("file", new File([file], file.name, { type: mimeOf(file) }));
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.setRequestHeader("x-csrf-token", csrf());
    xhr.responseType = "json";
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      const body = xhr.response ?? {};
      if (xhr.status >= 200 && xhr.status < 300 && !body.error) resolve(body as T);
      else reject(new Error(body.error ?? `Upload failed (HTTP ${xhr.status})`));
    };
    xhr.onerror = () => reject(new Error("Network error during upload"));
    xhr.send(fd);
  });
}

export async function uploadMedia(file: File, opts: { category?: string; alt?: string; replace?: MediaItem; onProgress?: (pct: number) => void } = {}): Promise<MediaItem> {
  const r = await send<{ item: MediaItem }>("/api/admin/media/upload", { category: opts.category ?? "general", alt: opts.alt ?? "", title: file.name.slice(0, 200), replaceId: opts.replace?.id ?? "" }, file, opts.onProgress);
  return r.item;
}

/** Private survey document upload (land projects) — stored outside the public media folders. */
export async function uploadPrivateDocument(file: File, projectId: string) {
  return send<{ id: string; name: string }>("/api/admin/documents", { landProjectId: projectId, kind: "survey" }, file);
}

export const fmtBytes = (n: number) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
