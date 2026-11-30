import "server-only";
import { NextResponse } from "next/server";
import { getSession, verifyCsrf } from "@/lib/auth/session";
import { getStaff, type Staff } from "./auth";
import type { Permission } from "./permissions";

/** Auth for admin API routes: verified session + any of the given permissions; CSRF token for mutations. */
export async function apiStaff(req: Request, perms: Permission[], opts: { mutation?: boolean } = {}): Promise<{ staff: Staff } | { error: NextResponse }> {
  const staff = await getStaff();
  if (!staff) return { error: NextResponse.json({ error: "Please sign in again." }, { status: 401, headers: { "Cache-Control": "no-store" } }) };
  if (!perms.some((p) => staff.permissions.includes(p))) return { error: NextResponse.json({ error: "Not permitted for your role." }, { status: 403, headers: { "Cache-Control": "no-store" } }) };
  if (opts.mutation) {
    const s = await getSession();
    if (!s || !(await verifyCsrf(req, s))) return { error: NextResponse.json({ error: "Security check failed. Reload the page and try again." }, { status: 403 }) };
  }
  return { staff };
}
