"use client";
/* eslint-disable @next/next/no-img-element -- admin media previews */
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge, Button, Card, ConfirmButton, Input, Label, Select, Textarea, Toggle, useAction, useToast } from "./ui";
import { uploadMedia, fmtBytes, type MediaItem } from "./upload";
import { addEnquiryNote, createUser, deleteMedia, issueUserResetLink, updateEnquiry, updateMedia, updateUser } from "@/app/admin/actions/ops";
import { MEDIA_CATEGORIES } from "@/lib/admin/media";
import { ROLE_LABEL, type Role } from "@/lib/admin/permissions";

/* ------------------------------ media library ------------------------------ */

export function MediaLibrary({ items, total }: { items: MediaItem[]; total: number }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const [sel, setSel] = useState<MediaItem | null>(null);
  const [category, setCategory] = useState("general");
  const { pending, exec } = useAction();
  const upload = async (files: FileList | File[], replace?: MediaItem) => {
    setBusy(true);
    let n = 0;
    for (const f of Array.from(files)) {
      try {
        await uploadMedia(f, { category, replace });
        n++;
      } catch (e) {
        toast({ ok: false, message: `${f.name}: ${(e as Error).message}` });
      }
    }
    setBusy(false);
    if (n) toast({ ok: true, message: replace ? "File replaced — existing references keep working." : `Uploaded ${n} file${n > 1 ? "s" : ""}.` });
    router.refresh();
  };
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div>
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            upload(e.dataTransfer.files);
          }}
          className={`mb-4 flex cursor-pointer flex-col items-center rounded-lg border-2 border-dashed bg-white px-4 py-8 text-sm ${drag ? "border-slate-700" : "border-slate-300 text-slate-500"}`}
        >
          {busy ? "Uploading & optimising…" : "Drag & drop files, or click to choose — JPG, PNG, WebP, AVIF, SVG (sanitised), MP4/WebM, GLB — size limits are set on the server"}
          <input type="file" multiple className="hidden" accept="image/*,video/mp4,video/webm,.glb,.svg" onChange={(e) => e.target.files && upload(e.target.files)} />
        </label>
        <div className="mb-3 flex items-center gap-2 text-xs text-slate-500">
          Upload category:
          <Select aria-label="Upload category" value={category} onChange={(e) => setCategory(e.target.value)} options={MEDIA_CATEGORIES.map((c) => ({ value: c, label: c }))} className="h-8 w-40 py-1" />
          <span className="ml-auto">{total} files</span>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {items.map((m) => (
            <button key={m.id} type="button" onClick={() => setSel(m)} className={`overflow-hidden rounded-md border bg-white text-left ${sel?.id === m.id ? "border-slate-900 ring-2 ring-slate-900" : "border-slate-200"}`}>
              <div className="aspect-[4/3] bg-slate-100">
                {m.kind === "video" ? <video src={m.url} className="h-full w-full object-cover" muted /> : m.kind === "model" ? <div className="grid h-full place-items-center text-xs text-slate-500">GLB</div> : <img src={m.variants?.["640"] ?? m.url} alt={m.alt} className="h-full w-full object-cover" loading="lazy" />}
              </div>
              <p className="truncate px-2 pt-1 text-xs">{m.title}</p>
              <p className="flex justify-between px-2 pb-1 text-[10px] text-slate-400">
                <span>{m.category}</span>
                <span>{fmtBytes(m.size_bytes)}</span>
              </p>
            </button>
          ))}
        </div>
        {!items.length && <p className="py-10 text-center text-sm text-slate-500">No media yet.</p>}
      </div>
      {sel && (
        <Card title="File details" className="self-start lg:sticky lg:top-6">
          <MediaDetails
            key={sel.id}
            m={sel}
            pending={pending}
            onSave={(v) => exec(() => updateMedia(sel.id, v))}
            onDelete={() => exec(() => deleteMedia(sel.id), { onOk: () => setSel(null) })}
            onReplace={(f) => upload([f], sel)}
          />
        </Card>
      )}
    </div>
  );
}

function MediaDetails({ m, onSave, onDelete, onReplace, pending }: { m: MediaItem; onSave: (v: { alt: string; title: string; category: string }) => void; onDelete: () => void; onReplace: (f: File) => void; pending: boolean }) {
  const [v, setV] = useState({ alt: m.alt, title: m.title, category: m.category });
  const toast = useToast();
  return (
    <div className="space-y-3 text-sm">
      {m.kind === "video" ? <video src={m.url} controls className="w-full rounded" /> : m.kind !== "model" && <img src={m.url} alt={m.alt} className="w-full rounded border border-slate-200" />}
      <p className="text-xs text-slate-500">
        {m.mime} · {fmtBytes(m.size_bytes)} {m.width ? `· ${m.width}×${m.height}` : ""} {Object.keys(m.variants ?? {}).length ? `· variants ${Object.keys(m.variants).join("/")}` : ""}
      </p>
      <div>
        <Label htmlFor="m-title">Title</Label>
        <Input id="m-title" value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} />
      </div>
      <div>
        <Label htmlFor="m-alt" hint="Describe the image for screen readers and SEO.">
          Alt text
        </Label>
        <Textarea id="m-alt" rows={2} value={v.alt} onChange={(e) => setV({ ...v, alt: e.target.value })} />
      </div>
      <div>
        <Label htmlFor="m-cat">Category</Label>
        <Select id="m-cat" value={v.category} onChange={(e) => setV({ ...v, category: e.target.value })} options={MEDIA_CATEGORIES.map((c) => ({ value: c, label: c }))} />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={pending} onClick={() => onSave(v)}>
          Save
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            navigator.clipboard.writeText(m.url);
            toast({ ok: true, message: "URL copied." });
          }}
        >
          Copy URL
        </Button>
        <label className="inline-flex h-8 cursor-pointer items-center rounded-md border border-slate-300 px-3 text-xs font-medium hover:bg-slate-50">
          Replace
          <input type="file" className="hidden" onChange={(e) => e.target.files?.[0] && onReplace(e.target.files[0])} />
        </label>
        <ConfirmButton label="Delete this file? Deletion is blocked if it is still in use." onConfirm={onDelete}>
          Delete
        </ConfirmButton>
      </div>
    </div>
  );
}

/* ------------------------------ enquiries ------------------------------ */

const STATUSES = [
  ["new", "New"],
  ["contacted", "Contacted"],
  ["qualified", "Qualified"],
  ["site_visit_scheduled", "Site Visit Scheduled"],
  ["closed", "Closed"],
  ["archived", "Archived"],
] as const;

export function EnquiryControls({ id, status, isRead, assignedTo, staff }: { id: string; status: string; isRead: boolean; assignedTo: string | null; staff: { id: string; label: string }[] }) {
  const { pending, exec } = useAction();
  return (
    <div className="space-y-4">
      <div>
        <Label htmlFor="e-status">Status</Label>
        <Select id="e-status" value={status} disabled={pending} onChange={(e) => exec(() => updateEnquiry(id, { status: e.target.value }))} options={STATUSES.map(([value, label]) => ({ value, label }))} />
      </div>
      <div>
        <Label htmlFor="e-assign">Assigned to</Label>
        <Select id="e-assign" value={assignedTo ?? ""} disabled={pending} onChange={(e) => exec(() => updateEnquiry(id, { assigned_to: e.target.value || null }))} options={[{ value: "", label: "Unassigned" }, ...staff.map((s) => ({ value: s.id, label: s.label }))]} />
      </div>
      <Toggle checked={isRead} onChange={(v) => exec(() => updateEnquiry(id, { is_read: v }))} label={isRead ? "Read" : "Unread"} />
    </div>
  );
}

export function NoteForm({ id }: { id: string }) {
  const [body, setBody] = useState("");
  const { pending, exec } = useAction();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        exec(() => addEnquiryNote(id, body), { onOk: () => setBody("") });
      }}
      className="space-y-2"
    >
      <Textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="Internal note (never shown to the customer)…" rows={3} aria-label="Internal note" />
      <Button size="sm" disabled={pending || !body.trim()}>
        Add note
      </Button>
    </form>
  );
}

/* ------------------------------ users ------------------------------ */

function OneTimeLink({ link, onClose }: { link: string; onClose: () => void }) {
  return (
    <div className="mt-3 rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900" role="status">
      <p className="font-medium">One-time set-password link (valid 1 hour, shown once):</p>
      <div className="mt-2 flex gap-2">
        <input readOnly value={link} className="h-8 flex-1 rounded border border-amber-300 bg-white px-2 font-mono text-[11px]" onFocus={(e) => e.currentTarget.select()} aria-label="Set-password link" />
        <Button size="sm" variant="secondary" type="button" onClick={() => navigator.clipboard?.writeText(link)}>
          Copy
        </Button>
        <Button size="sm" variant="secondary" type="button" onClick={onClose}>
          Done
        </Button>
      </div>
      <p className="mt-2">Send it over a trusted channel. Anyone with this link can set the password.</p>
    </div>
  );
}

export function InviteForm() {
  const [v, setV] = useState({ email: "", fullName: "", role: "content_manager" });
  const [link, setLink] = useState("");
  const { pending, exec } = useAction();
  return (
    <>
      <form
        className="grid gap-3 sm:grid-cols-[1fr_1fr_200px_auto]"
        onSubmit={(e) => {
          e.preventDefault();
          exec(() => createUser(v), {
            onOk: (r) => {
              setV({ email: "", fullName: "", role: "content_manager" });
              if (r.ok && r.data) setLink((r.data as { link: string }).link);
            },
          });
        }}
      >
        <Input placeholder="Email" type="email" required value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} aria-label="Email" />
        <Input placeholder="Full name" value={v.fullName} onChange={(e) => setV({ ...v, fullName: e.target.value })} aria-label="Full name" />
        <Select value={v.role} onChange={(e) => setV({ ...v, role: e.target.value })} options={Object.entries(ROLE_LABEL).map(([value, label]) => ({ value, label }))} aria-label="Role" />
        <Button disabled={pending}>Create account</Button>
      </form>
      {link && <OneTimeLink link={link} onClose={() => setLink("")} />}
    </>
  );
}

export function UserRow({ u, self }: { u: { id: string; email: string; full_name: string; role: Role | null; active: boolean; last_login_at?: string | null; locked?: boolean }; self: boolean }) {
  const { pending, exec } = useAction();
  const [link, setLink] = useState("");
  return (
    <tr>
      <td className="px-4 py-2.5">
        <p className="font-medium">{u.full_name || "—"}</p>
        <p className="text-xs text-slate-500">{u.email}</p>
        <p className="text-[11px] text-slate-400">{u.last_login_at ? `Last sign-in ${new Date(u.last_login_at).toLocaleString("en-GB")}` : "Never signed in"}</p>
        {link && <OneTimeLink link={link} onClose={() => setLink("")} />}
      </td>
      <td className="px-4 py-2.5">
        <Select
          aria-label={`Role for ${u.email}`}
          value={u.role ?? ""}
          disabled={pending || self}
          onChange={(e) => exec(() => updateUser(u.id, { role: e.target.value || null }))}
          options={[{ value: "", label: "No access" }, ...Object.entries(ROLE_LABEL).map(([value, label]) => ({ value, label }))]}
          className="h-8 w-48 py-1"
        />
      </td>
      <td className="px-4 py-2.5">
        {u.active ? <Badge tone="green">Active</Badge> : <Badge tone="red">Deactivated</Badge>} {u.locked && <Badge tone="amber">Locked</Badge>}
      </td>
      <td className="px-4 py-2.5 text-right">
        {!self && (
          <span className="inline-flex gap-2">
            <Button size="sm" variant="secondary" disabled={pending || !u.active} onClick={() => exec(() => issueUserResetLink(u.id), { refresh: false, onOk: (r) => r.ok && r.data && setLink((r.data as { link: string }).link) })}>
              Reset link
            </Button>
            <Button size="sm" variant={u.active ? "danger" : "secondary"} disabled={pending} onClick={() => exec(() => updateUser(u.id, { active: !u.active }))}>
              {u.active ? "Deactivate" : "Reactivate"}
            </Button>
          </span>
        )}
      </td>
    </tr>
  );
}
