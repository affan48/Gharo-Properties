import "server-only";
import { db } from "@/lib/db";

/** Collects every uploaded-media URL (/media/…) inside any JSON-like value. */
export function mediaUrls(value: unknown, out = new Set<string>()): Set<string> {
  if (typeof value === "string") {
    const m = value.match(/^\/media\/[A-Za-z0-9/_.-]+/);
    if (m) out.add(m[0].replace(/-\d+w\.webp$/, "")); // responsive variants resolve to their original below
  } else if (Array.isArray(value)) value.forEach((v) => mediaUrls(v, out));
  else if (value && typeof value === "object") Object.values(value).forEach((v) => mediaUrls(v, out));
  return out;
}

/**
 * Replaces the media_references rows for one entity field, so the Media Library knows where each
 * asset is used (and refuses to delete assets that are still referenced).
 */
export async function syncMediaRefs(entityType: string, entityId: string, field: string, value: unknown) {
  try {
    const urls = [...mediaUrls(value)];
    const assets = urls.length ? await db().mediaAsset.findMany({ where: { deletedAt: null, OR: urls.map((u) => ({ url: { startsWith: u.replace(/\.[a-z0-9]+$/, "") } })) }, select: { id: true } }) : [];
    await db().$transaction([
      db().mediaReference.deleteMany({ where: { entityType, entityId, field } }),
      ...(assets.length ? [db().mediaReference.createMany({ data: assets.map((a) => ({ mediaId: a.id, entityType, entityId, field })), skipDuplicates: true })] : []),
    ]);
  } catch (e) {
    console.warn("[media refs] sync failed:", (e as Error).message);
  }
}

export async function dropMediaRefs(entityType: string, entityId: string) {
  await db().mediaReference.deleteMany({ where: { entityType, entityId } }).catch(() => {});
}
