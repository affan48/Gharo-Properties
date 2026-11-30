import { redirect } from "next/navigation";
import { getSignedInWithoutRole, getStaff } from "@/lib/admin/auth";
import Shell from "@/components/admin/Shell";
import { signOut } from "@/app/admin/actions/auth";

export const dynamic = "force-dynamic";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const staff = await getStaff();
  if (!staff) {
    const email = await getSignedInWithoutRole();
    if (!email) redirect("/admin/login");
    return (
      <div className="mx-auto max-w-md px-6 py-20 text-center">
        <h1 className="text-xl font-semibold">No admin access</h1>
        <p className="mt-2 text-sm text-slate-600">
          {email} is signed in but has no active staff role. Ask a Super Admin to assign one in Users &amp; Roles.
        </p>
        <form action={signOut} className="mt-6">
          <button className="h-10 rounded-md border border-slate-300 px-4 text-sm">Sign out</button>
        </form>
      </div>
    );
  }
  return (
    <Shell role={staff.role} email={staff.email} name={staff.fullName} permissions={staff.permissions}>
      {/* per-session CSRF token for fetch() uploads (Server Actions are protected by Next's Origin check) */}
      <span hidden id="gp-csrf" data-token={staff.csrf} />
      {children}
    </Shell>
  );
}
