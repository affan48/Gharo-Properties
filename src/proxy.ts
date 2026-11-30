import { NextResponse, type NextRequest } from "next/server";

/**
 * Cheap edge gate for /admin: signed-out visitors (no session cookie) are redirected to the login page.
 * The cookie is NOT trusted here — every admin page, Server Action and API route re-validates the
 * session against the MySQL sessions table and checks role permissions server-side.
 */
const OPEN = ["/admin/login", "/admin/forgot-password", "/admin/reset-password"];

export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const open = OPEN.some((p) => path.startsWith(p));
  if (!open && !request.cookies.get("gp_session")?.value) {
    const to = request.nextUrl.clone();
    to.pathname = "/admin/login";
    to.search = path === "/admin" ? "" : `?next=${encodeURIComponent(path)}`;
    const r = NextResponse.redirect(to);
    r.headers.set("X-Robots-Tag", "noindex, nofollow");
    return r;
  }
  const res = NextResponse.next();
  res.headers.set("X-Robots-Tag", "noindex, nofollow");
  res.headers.set("Cache-Control", "no-store");
  return res;
}

export const config = { matcher: ["/admin/:path*"] };
