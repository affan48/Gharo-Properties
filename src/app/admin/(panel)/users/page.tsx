import { requirePage } from "@/lib/admin/auth";
import { Card, PageHeader, Table } from "@/components/admin/ui";
import { InviteForm, UserRow } from "@/components/admin/OpsEditors";
import { ROLE_LABEL, type Role } from "@/lib/admin/permissions";

export const metadata = { title: "Users & Roles" };

const isLocked = (until: Date | null) => !!until && until.getTime() > Date.now();

export default async function UsersAdmin() {
  const { staff, db } = await requirePage("users");
  const [users, roles] = await Promise.all([
    db.user.findMany({ where: { deletedAt: null }, orderBy: { createdAt: "asc" }, select: { id: true, email: true, fullName: true, active: true, createdAt: true, lastLoginAt: true, lockedUntil: true, roles: { select: { roleId: true } } } }),
    db.role.findMany({ include: { permissions: { select: { permissionId: true } } } }),
  ]);
  const ORDER: Role[] = ["super_admin", "content_manager", "property_manager", "enquiry_manager"];
  return (
    <>
      <PageHeader title="Users & Roles" description="Create staff accounts and assign roles. Every page, action and API route checks the role's permissions on the server." />
      <Card title="Add a staff member" className="mb-6">
        <InviteForm />
        <p className="mt-2 text-xs text-slate-500">The account starts without a usable password. A one-time set-password link (valid 1 hour) is emailed when SMTP is configured, and is always shown to you so you can send it securely yourself.</p>
      </Card>
      <Table head={["User", "Role", "Status", ""]}>
        {users.map((u) => (
          <UserRow
            key={u.id}
            u={{ id: u.id, email: u.email, full_name: u.fullName, active: u.active, role: ORDER.find((r) => u.roles.some((x) => x.roleId === r)) ?? null, last_login_at: u.lastLoginAt?.toISOString() ?? null, locked: isLocked(u.lockedUntil) }}
            self={u.id === staff.id}
          />
        ))}
      </Table>
      <Card title="Role permissions" className="mt-6">
        <ul className="space-y-2 text-sm">
          {roles.map((r) => (
            <li key={r.id}>
              <span className="font-medium">{ROLE_LABEL[r.id as Role] ?? r.label}</span> — <span className="text-slate-600">{r.description}</span>
              <p className="text-xs text-slate-400">{r.permissions.map((p) => p.permissionId).join(", ")}</p>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
