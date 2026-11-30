import { requirePage } from "@/lib/admin/auth";
import { Card, PageHeader } from "@/components/admin/ui";
import { CreatePolicyForm, PolicyList } from "@/components/admin/PolicyEditors";

export const metadata = { title: "Policies & Legal Pages" };

export default async function PoliciesAdmin() {
  const { db } = await requirePage("pages");
  const pages = await db.page.findMany({
    where: { kind: "policy", deletedAt: null },
    orderBy: [{ footerPosition: "asc" }, { title: "asc" }],
    select: { id: true, title: true, slug: true, status: true, footerLabel: true, showInFooter: true, updatedAt: true, sections: { select: { dirty: true } } },
  });
  const rows = pages.map((p) => ({ id: p.id, title: p.title, slug: p.slug, status: p.status, footerLabel: p.footerLabel, showInFooter: p.showInFooter, dirty: p.sections.some((s) => s.dirty), updatedAt: p.updatedAt.toISOString() }));
  return (
    <>
      <PageHeader
        title="Policies & Legal Pages"
        description="Privacy, terms, disclaimers and other legal pages. Edit content with drafts and revisions, publish when approved, and control the footer's legal links (label, visibility and order)."
      />
      <Card title="Footer legal links & pages" className="mb-6">
        <PolicyList rows={rows} />
      </Card>
      <Card title="Create a policy page">
        <CreatePolicyForm />
        <p className="mt-2 text-xs text-slate-500">New policies start as hidden drafts. Generated policy text must be reviewed by the business owner and a legal adviser before publishing.</p>
      </Card>
    </>
  );
}
