import { requirePage } from "@/lib/admin/auth";
import { row } from "@/lib/rows";
import { PageHeader } from "@/components/admin/ui";
import { MediaLibrary } from "@/components/admin/OpsEditors";
import type { MediaItem } from "@/components/admin/upload";
import { MEDIA_CATEGORIES } from "@/lib/admin/media";

export const metadata = { title: "Media Library" };

export default async function MediaAdmin({ searchParams }: { searchParams: Promise<{ q?: string; category?: string; kind?: string }> }) {
  const { db } = await requirePage("media");
  const { q = "", category = "", kind = "" } = await searchParams;
  const where = {
    deletedAt: null,
    ...(q ? { OR: [{ title: { contains: q.slice(0, 80) } }, { alt: { contains: q.slice(0, 80) } }] } : {}),
    ...(category ? { category } : {}),
    ...(kind ? { kind } : {}),
  };
  const [found, count] = await Promise.all([
    db.mediaAsset.findMany({ where, orderBy: { createdAt: "desc" }, take: 120, include: { _count: { select: { references: true } } } }),
    db.mediaAsset.count({ where }),
  ]);
  const data = found.map((m) => ({ ...row(m), path: m.storagePath, references: m._count.references }));
  return (
    <>
      <PageHeader title="Media Library" description="Images are optimised to WebP with responsive variants on upload. Files still used anywhere on the site cannot be deleted." />
      <form className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Search title or alt text…" className="h-10 w-64 rounded-md border border-slate-300 px-3 text-sm" />
        <select name="category" defaultValue={category} className="h-10 rounded-md border border-slate-300 px-3 text-sm">
          <option value="">All categories</option>
          {MEDIA_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select name="kind" defaultValue={kind} className="h-10 rounded-md border border-slate-300 px-3 text-sm">
          <option value="">All types</option>
          <option value="image">Images</option>
          <option value="svg">SVG</option>
          <option value="video">Video</option>
          <option value="model">3D models</option>
        </select>
        <button className="h-10 rounded-md border border-slate-300 bg-white px-4 text-sm">Filter</button>
      </form>
      <MediaLibrary items={data as unknown as MediaItem[]} total={count} />
    </>
  );
}
