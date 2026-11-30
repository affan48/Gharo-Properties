import { NextResponse } from "next/server";
import { enquirySchema, INQUIRY_TYPES } from "@/lib/enquiry";
import { db, isDatabaseConfigured } from "@/lib/db";
import { hashIp } from "@/lib/auth/session";
import { hit } from "@/lib/auth/ratelimit";
import { escapeHtml as esc, isMailConfigured, sendMail } from "@/lib/mail";

export const runtime = "nodejs";

/**
 * Public enquiry endpoint.
 *  1. Validates (Zod), honeypot, per-IP rate limit.
 *  2. Stores the enquiry in MySQL (always attempted first — SMTP is optional).
 *  3. Sends an SMTP notification (Nodemailer) when configured and records the outcome
 *     (notification_status: sent | failed | not_configured).
 * It reports success only when the enquiry was stored or emailed — never otherwise.
 */

type Notification = "sent" | "failed" | "not_configured";

async function notify(e: { name: string; email: string; phone: string; property: string; message: string }, typeLabel: string): Promise<{ status: Notification; error?: string }> {
  const to = process.env.ENQUIRY_TO_EMAIL;
  if (!isMailConfigured() || !to) return { status: "not_configured" };
  const html = `<h2>New enquiry — ${esc(typeLabel)}</h2><p><b>Name:</b> ${esc(e.name)}<br/><b>Email:</b> ${esc(e.email)}<br/><b>Phone:</b> ${esc(e.phone)}<br/><b>Property:</b> ${esc(e.property || "—")}</p><p>${esc(e.message).split("\n").join("<br/>")}</p>`;
  const r = await sendMail({ to: to.split(",").map((s) => s.trim()).filter(Boolean), replyTo: e.email, subject: `Enquiry: ${typeLabel} — ${e.name}`, html, text: `${typeLabel}
${e.name} <${e.email}> ${e.phone}
${e.property}

${e.message}` });
  return r.ok ? { status: "sent" } : { status: "failed", error: r.error };
}

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (hit(`enquiry:${ip}`, 5, 10 * 60_000)) return NextResponse.json({ ok: false, code: "rate_limited", message: "Too many enquiries — please try again in a few minutes." }, { status: 429 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, code: "bad_request", message: "Invalid request." }, { status: 400 });
  }

  const parsed = enquirySchema.safeParse(body);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const k = String(issue.path[0] ?? "form");
      if (!fieldErrors[k]) fieldErrors[k] = issue.message;
    }
    if (fieldErrors.company) return NextResponse.json({ ok: true, stored: false, notification: "not_configured" }); // silently drop bots
    return NextResponse.json({ ok: false, code: "validation", fieldErrors, message: "Please check the highlighted fields." }, { status: 422 });
  }

  const e = parsed.data;
  const typeLabel = INQUIRY_TYPES.find((t) => t.value === e.type)?.label ?? e.type;
  const sourcePath = typeof (body as { sourcePath?: unknown }).sourcePath === "string" ? String((body as { sourcePath: string }).sourcePath).slice(0, 200) : "";

  // 1) store
  let storedId: string | null = null;
  if (isDatabaseConfigured()) {
    try {
      const row = await db().enquiry.create({
        data: { name: e.name, email: e.email, phone: e.phone, type: e.type, propertyRef: e.property ?? "", message: e.message, sourcePath, ipHash: hashIp(ip), notificationStatus: "pending" },
        select: { id: true },
      });
      storedId = row.id;
    } catch (err) {
      console.error("[enquiry] store failed:", (err as Error).message);
    }
  }

  // 2) notify
  const n = await notify({ ...e, property: e.property ?? "" }, typeLabel);
  if (storedId) await db().enquiry.update({ where: { id: storedId }, data: { notificationStatus: n.status, notificationError: (n.error ?? "").slice(0, 300) } }).catch(() => {});

  if (storedId || n.status === "sent") {
    return NextResponse.json({ ok: true, stored: !!storedId, notification: n.status });
  }
  if (n.status === "not_configured") {
    return NextResponse.json(
      { ok: false, code: "not_configured", message: "Online enquiries are not yet connected. Please contact us by WhatsApp, phone or email — your message has not been sent." },
      { status: 503 }
    );
  }
  return NextResponse.json({ ok: false, code: "delivery_failed", message: "We couldn't deliver your enquiry right now. Please try again or contact us on WhatsApp." }, { status: 502 });
}
