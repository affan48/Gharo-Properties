import "server-only";
import nodemailer, { type Transporter } from "nodemailer";

/**
 * Optional SMTP mail (works with a standard cPanel mailbox, e.g. mail.yourdomain.com:465).
 * Not required for the site to function — enquiries are stored in MySQL regardless.
 */
export const isMailConfigured = () => !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS && process.env.SMTP_FROM);

let transport: Transporter | null = null;
function getTransport() {
  transport ??= nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 465),
    secure: (process.env.SMTP_SECURE ?? "true") === "true",
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    connectionTimeout: 10_000,
    socketTimeout: 15_000,
  });
  return transport;
}

export async function sendMail(opts: { to: string | string[]; subject: string; html: string; text?: string; replyTo?: string }) {
  if (!isMailConfigured()) return { ok: false as const, error: "SMTP not configured" };
  try {
    await getTransport().sendMail({ from: process.env.SMTP_FROM, ...opts });
    return { ok: true as const };
  } catch (e) {
    return { ok: false as const, error: (e as Error).message.slice(0, 200) };
  }
}

export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
