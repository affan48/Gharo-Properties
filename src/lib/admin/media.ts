/** Media rules shared by the upload routes and the admin UI. Size limits for images/videos come from env (server). */
export const MEDIA_RULES = {
  image: { mimes: ["image/jpeg", "image/png", "image/webp", "image/avif"], ext: [".jpg", ".jpeg", ".png", ".webp", ".avif"], max: 10 * 1024 * 1024 },
  svg: { mimes: ["image/svg+xml"], ext: [".svg"], max: 1 * 1024 * 1024 },
  video: { mimes: ["video/mp4", "video/webm"], ext: [".mp4", ".webm"], max: 100 * 1024 * 1024 },
  model: { mimes: ["model/gltf-binary", "application/octet-stream"], ext: [".glb"], max: 40 * 1024 * 1024 },
} as const;

export type MediaKind = keyof typeof MEDIA_RULES;

const extOf = (name: string) => {
  const i = name.lastIndexOf(".");
  return i > 0 ? name.slice(i).toLowerCase() : "";
};

/**
 * Classifies by extension AND declared MIME — both must agree with the allow-list. Anything else
 * (PHP, JS, HTML, shell scripts, executables, archives…) is rejected.
 */
export function classify(name: string, mime: string): MediaKind | null {
  const ext = extOf(name);
  for (const [kind, rule] of Object.entries(MEDIA_RULES) as [MediaKind, (typeof MEDIA_RULES)[MediaKind]][]) {
    if ((rule.ext as readonly string[]).includes(ext) && ((rule.mimes as readonly string[]).includes(mime) || (kind === "model" && mime === ""))) return kind;
  }
  return null;
}

/** Magic-byte check of the actual file content (never trust the browser's MIME type). */
export function sniff(head: Buffer): "jpeg" | "png" | "webp" | "avif" | "mp4" | "webm" | "glb" | "svg" | "pdf" | null {
  const hex = head.subarray(0, 4).toString("hex");
  const ascii = (a: number, b: number) => head.subarray(a, b).toString("latin1");
  if (hex.startsWith("ffd8ff")) return "jpeg";
  if (hex === "89504e47") return "png";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "webp";
  if (ascii(4, 8) === "ftyp") return /^(avif|avis)$/.test(ascii(8, 12)) ? "avif" : "mp4";
  if (hex === "1a45dfa3") return "webm";
  if (ascii(0, 4) === "glTF") return "glb";
  if (ascii(0, 5) === "%PDF-") return "pdf";
  const text = head.toString("utf8").trimStart().toLowerCase();
  if (text.startsWith("<svg") || text.startsWith("<?xml") || text.startsWith("<!--")) return "svg";
  return null;
}

export const SNIFF_OK: Record<MediaKind, string[]> = { image: ["jpeg", "png", "webp", "avif"], svg: ["svg"], video: ["mp4", "webm"], model: ["glb"] };

export const RESPONSIVE_WIDTHS = [640, 1280, 1920] as const;

export const MEDIA_CATEGORIES = ["general", "hero", "properties", "rentals", "locations", "services", "branding", "land", "video", "3d"] as const;

/** Storage folder for a new upload, from its kind and library category. */
export function folderFor(kind: MediaKind, category: string) {
  if (kind === "video") return "videos" as const;
  if (kind === "model") return "models" as const;
  if (category === "properties" || category === "land") return "properties" as const;
  if (category === "rentals") return "rentals" as const;
  if (category === "hero") return "banners" as const;
  if (category === "branding") return "logos" as const;
  return "images" as const;
}

export function safeName(name: string) {
  const dot = name.lastIndexOf(".");
  const base = (dot > 0 ? name.slice(0, dot) : name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "file";
  // never end with "-<digits>w" (reserved for responsive variants)
  return base.replace(/-\d+w$/, "") + extOf(name).replace(/[^.a-z0-9]/g, "");
}

/** Removes active content from SVG: scripts, event handlers, external refs, foreignObject. */
export function sanitizeSvg(svg: string) {
  return svg
    .replace(/<\?xml[^>]*>/gi, "")
    .replace(/<\?php[\s\S]*?(\?>|$)/gi, "")
    .replace(/<!DOCTYPE[^>]*>/gi, "")
    .replace(/<!ENTITY[^>]*>/gi, "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<script[^>]*\/>/gi, "")
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|xlink:href)\s*=\s*("|')\s*(javascript:|data:text\/html|https?:)[^"']*\2/gi, "")
    .replace(/<(iframe|embed|object|link|meta)[\s\S]*?>/gi, "");
}
