"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge, Button, ConfirmButton, Input, Label, Toggle, useAction } from "./ui";
import { createPolicy, deletePolicy, publishPolicy, reorderPolicies, savePolicySettings, setPolicyFooter, unpublishPolicy } from "@/app/admin/actions/policies";

export type PolicyRow = { id: string; title: string; slug: string; status: string; footerLabel: string; showInFooter: boolean; dirty: boolean; updatedAt: string };

/** Policy list with footer order (move up/down), footer visibility and status. */
export function PolicyList({ rows: initial }: { rows: PolicyRow[] }) {
  const [rows, setRows] = useState(initial);
  const [changed, setChanged] = useState(false);
  const { pending, exec } = useAction();
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= rows.length) return;
    const next = [...rows];
    [next[i], next[j]] = [next[j], next[i]];
    setRows(next);
    setChanged(true);
  };
  if (!rows.length) return <p className="text-sm text-slate-500">No policy pages yet.</p>;
  return (
    <div>
      <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
        {rows.map((r, i) => (
          <li key={r.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
            <div className="flex shrink-0 gap-1">
              <Button size="sm" variant="ghost" aria-label={`Move ${r.title} up`} disabled={i === 0 || pending} onClick={() => move(i, -1)}>
                ↑
              </Button>
              <Button size="sm" variant="ghost" aria-label={`Move ${r.title} down`} disabled={i === rows.length - 1 || pending} onClick={() => move(i, 1)}>
                ↓
              </Button>
            </div>
            <div className="min-w-0 flex-1">
              <Link href={`/admin/policies/${r.id}`} className="font-medium hover:underline">
                {r.title}
              </Link>
              <p className="truncate font-mono text-xs text-slate-500">/{r.slug}</p>
              <p className="mt-1 text-xs text-slate-500">Footer label: “{r.footerLabel || r.title}”</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={r.status === "published" ? "green" : "amber"}>{r.status === "published" ? "Published" : "Draft"}</Badge>
              {r.dirty && <Badge tone="amber">Unpublished edits</Badge>}
              <Toggle id={`footer-${r.id}`} checked={r.showInFooter} label="In footer" onChange={(v) => exec(() => setPolicyFooter(r.id, v), { onOk: () => setRows((rs) => rs.map((x) => (x.id === r.id ? { ...x, showInFooter: v } : x))) })} />
              <Link href={`/admin/policies/${r.id}`} className="ml-1 text-sm font-medium text-slate-900 hover:underline">
                Edit →
              </Link>
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex items-center gap-3">
        <Button disabled={!changed || pending} onClick={() => exec(() => reorderPolicies(rows.map((r) => r.id)), { onOk: () => setChanged(false) })}>
          Save footer order
        </Button>
        {changed && <span className="text-xs text-amber-700">Order changed — save to apply it to the footer.</span>}
      </div>
    </div>
  );
}

const toSlug = (t: string) => t.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);

export function CreatePolicyForm() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false); // follow the title until the slug is typed by hand
  const { pending, exec } = useAction();
  const effectiveSlug = slugEdited ? slug : toSlug(title);
  return (
    <form
      className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
      onSubmit={(e) => {
        e.preventDefault();
        exec(() => createPolicy({ title, slug: effectiveSlug }), { onOk: (r) => r.ok && r.data && router.push(`/admin/policies/${(r.data as { id: string }).id}`) });
      }}
    >
      <div>
        <Label htmlFor="np-title">Title</Label>
        <Input id="np-title" required value={title} placeholder="e.g. Refund Policy" onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div>
        <Label htmlFor="np-slug">URL slug</Label>
        <Input
          id="np-slug"
          required
          value={effectiveSlug}
          placeholder="refund-policy"
          onChange={(e) => {
            setSlugEdited(true);
            setSlug(e.target.value);
          }}
        />
      </div>
      <Button disabled={pending}>Create draft</Button>
    </form>
  );
}

/** Title, URL, footer link and publish state for one policy. Content is edited with the section editor. */
export function PolicySettings({ policy }: { policy: PolicyRow }) {
  const router = useRouter();
  const [v, setV] = useState({ title: policy.title, slug: policy.slug, footerLabel: policy.footerLabel, showInFooter: policy.showInFooter });
  const { pending, exec } = useAction();
  const live = policy.status === "published";
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={live ? "green" : "amber"}>{live ? "Published" : "Draft — hidden from visitors"}</Badge>
        {policy.dirty && <Badge tone="amber">Unpublished edits</Badge>}
      </div>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          exec(() => savePolicySettings(policy.id, v));
        }}
      >
        <div>
          <Label htmlFor="ps-title">Page title</Label>
          <Input id="ps-title" required value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} />
        </div>
        <div>
          <Label htmlFor="ps-slug" hint="Changing it creates a redirect from the old address.">
            URL slug
          </Label>
          <Input id="ps-slug" required value={v.slug} onChange={(e) => setV({ ...v, slug: e.target.value })} />
        </div>
        <div>
          <Label htmlFor="ps-label">Footer link label</Label>
          <Input id="ps-label" value={v.footerLabel} placeholder={v.title} onChange={(e) => setV({ ...v, footerLabel: e.target.value })} />
        </div>
        <Toggle id="ps-footer" checked={v.showInFooter} label="Show link in the footer" onChange={(x) => setV({ ...v, showInFooter: x })} />
        <Button disabled={pending}>Save settings</Button>
      </form>
      <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-4">
        <Button variant="primary" disabled={pending} onClick={() => exec(() => publishPolicy(policy.id))}>
          {live ? "Publish latest changes" : "Publish policy"}
        </Button>
        {live && (
          <Button variant="secondary" disabled={pending} onClick={() => exec(() => unpublishPolicy(policy.id))}>
            Unpublish
          </Button>
        )}
        <ConfirmButton label={`Delete “${policy.title}” permanently?`} onConfirm={() => exec(() => deletePolicy(policy.id), { onOk: () => router.push("/admin/policies") })}>
          Delete
        </ConfirmButton>
      </div>
    </div>
  );
}
