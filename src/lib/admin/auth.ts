import "server-only";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import type { Permission, Role } from "./permissions";

export interface Staff {
  id: string;
  email: string;
  fullName: string;
  /** primary role (for display) */
  role: Role;
  roles: Role[];
  permissions: Permission[];
  csrf: string;
  sessionId: string;
}

const ORDER: Role[] = ["super_admin", "content_manager", "property_manager", "enquiry_manager"];

/** Current signed-in staff member, verified server-side against the sessions table. */
export async function getStaff(): Promise<Staff | null> {
  const s = await getSession();
  if (!s || !s.roles.length) return null;
  const roles = ORDER.filter((r) => s.roles.includes(r));
  if (!roles.length) return null;
  return { id: s.id, email: s.email, fullName: s.fullName, role: roles[0], roles, permissions: [...s.permissions] as Permission[], csrf: s.csrfSecret, sessionId: s.sessionId };
}

/** Signed in but without an active role. */
export async function getSignedInWithoutRole() {
  const s = await getSession();
  return s && !s.roles.length ? s.email : null;
}

export const hasPerm = (staff: Staff | null | undefined, p: Permission) => !!staff && staff.permissions.includes(p);

/** Page guard: redirects to login, or to the dashboard when the role lacks permission. */
export async function requirePage(perm: Permission) {
  const staff = await getStaff();
  if (!staff) redirect("/admin/login");
  if (!hasPerm(staff, perm)) redirect("/admin?denied=" + perm);
  return { staff, db: db() };
}

export class ActionError extends Error {}

/** Server Action guard — never trust the client. Next.js also verifies the Origin header for Server Actions (CSRF). */
export async function requireAction(perm: Permission) {
  const staff = await getStaff();
  if (!staff) throw new ActionError("Your session has expired. Please sign in again.");
  if (!hasPerm(staff, perm)) throw new ActionError("You do not have permission for this action.");
  return { staff, db: db() };
}
