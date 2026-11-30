import Link from "next/link";
import { requirePage } from "@/lib/admin/auth";
import { can } from "@/lib/admin/permissions";
import { Badge, Card, PageHeader } from "@/components/admin/ui";

export const metadata = { title: "Dashboard" };

type Count = number | null;

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const { staff, db } = await requirePage("dashboard");
  const { denied } = await searchParams;
  const r = staff.permissions;
  // Every figure is a live COUNT(*) against MySQL; areas outside the role are not queried at all.
  const n = async (allowed: boolean, q: () => Promise<number>): Promise<Count> => (allowed ? q().catch(() => null) : null);
  const P = can(r, "properties");
  const E = can(r, "enquiries");
  const C = can(r, "pages");
  const S = can(r, "sections");
  const live = { deletedAt: null };
  const [total, available, sold, offer, rentals, enq, unread, visits, published, drafts] = await Promise.all([
    n(P, () => db.property.count({ where: live })),
    n(P, () => db.property.count({ where: { ...live, availability: "available" } })),
    n(P, () => db.property.count({ where: { ...live, availability: "sold" } })),
    n(P, () => db.property.count({ where: { ...live, availability: "under-offer" } })),
    n(can(r, "rentals"), () => db.rental.count({ where: { ...live, status: "published" } })),
    n(E, () => db.enquiry.count()),
    n(E, () => db.enquiry.count({ where: { isRead: false } })),
    n(E, () => db.enquiry.count({ where: { type: "site-visit" } })),
    n(C, () => db.page.count({ where: { ...live, status: "published" } })),
    n(S || C, () => db.pageSection.count({ where: { dirty: true } })),
  ]);
  const [recentSections, activity, recentEnq] = await Promise.all([
    S || C ? db.pageSection.findMany({ orderBy: { draftUpdatedAt: "desc" }, take: 6, select: { id: true, key: true, dirty: true, page: { select: { title: true } } } }) : null,
    can(r, "activity") ? db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 8 }) : null,
    E ? db.enquiry.findMany({ orderBy: { createdAt: "desc" }, take: 5, select: { id: true, name: true, type: true, status: true, createdAt: true, isRead: true } }) : null,
  ]);

  const stats: [string, Count, string?][] = [
    ["Total properties", total, "/admin/properties"],
    ["Available", available, "/admin/properties"],
    ["Under offer", offer, "/admin/properties"],
    ["Sold", sold, "/admin/properties"],
    ["Active rentals", rentals, "/admin/rentals"],
    ["Total enquiries", enq, "/admin/enquiries"],
    ["Unread enquiries", unread, "/admin/enquiries?read=unread"],
    ["Site visit requests", visits, "/admin/enquiries?type=site-visit"],
    ["Published pages", published, "/admin/pages"],
    ["Sections with drafts", drafts, "/admin/sections"],
  ];

  return (
    <>
      <PageHeader title={`Welcome${staff.fullName ? `, ${staff.fullName.split(" ")[0]}` : ""}`} description="Live figures from the database. Areas outside your role show —." />
      {denied && <p className="mb-4 rounded-md bg-amber-50 px-4 py-2 text-sm text-amber-800">Your role does not include access to “{denied}”.</p>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {stats.map(([label, v, href]) => (
          <Link key={label} href={href ?? "#"} className="rounded-lg border border-slate-200 bg-white p-4 hover:border-slate-400">
            <p className="text-xs text-slate-500">{label}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{v ?? "—"}</p>
          </Link>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card title="Quick actions">
          <div className="flex flex-wrap gap-2 text-sm">
            {can(r, "properties") && <Link className="rounded-md border border-slate-300 px-3 py-2 hover:bg-slate-50" href="/admin/properties/new">+ New property</Link>}
            {can(r, "rentals") && <Link className="rounded-md border border-slate-300 px-3 py-2 hover:bg-slate-50" href="/admin/rentals/new">+ New rental</Link>}
            {can(r, "land") && <Link className="rounded-md border border-slate-300 px-3 py-2 hover:bg-slate-50" href="/admin/land">Land cutting</Link>}
            {can(r, "pages") && <Link className="rounded-md border border-slate-300 px-3 py-2 hover:bg-slate-50" href="/admin/pages">Edit pages</Link>}
            {can(r, "media") && <Link className="rounded-md border border-slate-300 px-3 py-2 hover:bg-slate-50" href="/admin/media">Upload media</Link>}
            {can(r, "enquiries") && <Link className="rounded-md border border-slate-300 px-3 py-2 hover:bg-slate-50" href="/admin/enquiries">Open inbox</Link>}
          </div>
        </Card>
        {P && (
          <Card title="Property availability">
            {total ? (
              <div className="space-y-2">
                {(
                  [
                    ["Available", available, "bg-emerald-500"],
                    ["Under offer", offer, "bg-sky-500"],
                    ["Sold", sold, "bg-slate-400"],
                  ] as const
                ).map(([l, v, c]) => (
                  <div key={l}>
                    <div className="flex justify-between text-xs text-slate-600">
                      <span>{l}</span>
                      <span>{v ?? 0}</span>
                    </div>
                    <div className="mt-1 h-2 rounded bg-slate-100">
                      <div className={`h-2 rounded ${c}`} style={{ width: `${((v ?? 0) / (total || 1)) * 100}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">No properties yet.</p>
            )}
          </Card>
        )}
        {recentEnq && (
          <Card title="Recent enquiries" actions={<Link href="/admin/enquiries" className="text-xs text-slate-600 hover:underline">All →</Link>}>
            {recentEnq.length ? (
              <ul className="divide-y divide-slate-100 text-sm">
                {recentEnq.map((e) => (
                  <li key={e.id} className="flex items-center justify-between gap-2 py-2">
                    <Link href={`/admin/enquiries/${e.id}`} className={`truncate hover:underline ${e.isRead ? "" : "font-semibold"}`}>
                      {e.name}
                    </Link>
                    <span className="flex shrink-0 items-center gap-2">
                      <Badge>{e.type}</Badge>
                      <span className="text-xs text-slate-400">{e.createdAt.toLocaleDateString("en-GB")}</span>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-500">No enquiries yet.</p>
            )}
          </Card>
        )}
        {recentSections && (
          <Card title="Recently edited sections">
            <ul className="divide-y divide-slate-100 text-sm">
              {recentSections.map((s) => (
                <li key={s.id} className="flex items-center justify-between py-2">
                  <Link href={`/admin/sections/${s.id}`} className="hover:underline">
                    {s.page.title} · {s.key}
                  </Link>
                  {s.dirty ? <Badge tone="amber">Unpublished changes</Badge> : <Badge tone="green">Published</Badge>}
                </li>
              ))}
            </ul>
          </Card>
        )}
        {activity && (
          <Card title="Recent activity" actions={<Link href="/admin/activity" className="text-xs text-slate-600 hover:underline">Log →</Link>}>
            <ul className="space-y-1.5 text-xs text-slate-600">
              {activity.map((a) => (
                <li key={String(a.id)}>
                  <span className="text-slate-400">{a.createdAt.toLocaleString("en-GB")}</span> · {a.actorEmail} · <span className="font-medium text-slate-800">{a.action}</span> {a.entityType}
                </li>
              ))}
              {!activity.length && <li>No activity yet.</li>}
            </ul>
          </Card>
        )}
      </div>
    </>
  );
}
