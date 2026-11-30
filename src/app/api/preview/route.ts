import { draftMode } from "next/headers";
import { NextResponse } from "next/server";
import { getStaff } from "@/lib/admin/auth";

/** Enables Draft Mode for signed-in staff only, then opens the requested public path. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const path = url.searchParams.get("path") ?? "/";
  const safe = path.startsWith("/") && !path.startsWith("//") && !path.startsWith("/admin") ? path : "/";
  const staff = await getStaff();
  if (!staff) return NextResponse.redirect(new URL("/admin/login", url.origin));
  (await draftMode()).enable();
  return NextResponse.redirect(new URL(safe, url.origin));
}
