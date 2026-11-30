"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { dummyVerify, hashPassword, passwordProblem, verifyPassword } from "@/lib/auth/password";
import { clientInfo, createSession, destroySession, getSession, hashIp, hashToken, revokeUserSessions } from "@/lib/auth/session";
import { recordAttempt, tooManyAttempts } from "@/lib/auth/ratelimit";
import { escapeHtml, isMailConfigured, sendMail } from "@/lib/mail";
import { issueResetToken } from "@/lib/auth/reset";

type State = { ok: boolean; message: string; email?: string } | null;
const GENERIC = "Incorrect email or password.";
const MAX_FAILS = 5;
const LOCK_MS = 15 * 60 * 1000;

export async function signIn(_: State, form: FormData): Promise<State> {
  const parsed = z.object({ email: z.string().trim().toLowerCase().email().max(191), password: z.string().min(1).max(200) }).safeParse({ email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return { ok: false, message: GENERIC, email: String(form.get("email") ?? "").slice(0, 191) };
  const { email, password } = parsed.data;
  const { ip } = await clientInfo();
  const ipKey = `ip:${hashIp(ip)}`;
  const emailKey = `email:${email}`;
  if ((await tooManyAttempts(ipKey, 20)) || (await tooManyAttempts(emailKey, MAX_FAILS))) {
    return { ok: false, message: "Too many sign-in attempts. Please wait 15 minutes and try again.", email };
  }
  const user = await db().user.findFirst({ where: { email, deletedAt: null } });
  if (!user) {
    await dummyVerify();
    await recordAttempt(emailKey, false);
    await recordAttempt(ipKey, false);
    return { ok: false, message: GENERIC, email: String(form.get("email") ?? "").slice(0, 191) };
  }
  if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) return { ok: false, message: "This account is temporarily locked after repeated failed sign-ins. Try again later.", email };
  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid || !user.active) {
    const fails = user.failedLogins + 1;
    await db().user.update({ where: { id: user.id }, data: { failedLogins: fails, lockedUntil: fails >= MAX_FAILS ? new Date(Date.now() + LOCK_MS) : null } });
    await recordAttempt(emailKey, false);
    await recordAttempt(ipKey, false);
    return { ok: false, message: GENERIC, email: String(form.get("email") ?? "").slice(0, 191) };
  }
  await db().user.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() } });
  await recordAttempt(emailKey, true);
  await recordAttempt(ipKey, true);
  await destroySession(); // session rotation: never reuse a pre-login token
  await createSession(user.id);
  await db().auditLog.create({ data: { actorId: user.id, actorEmail: user.email, action: "auth.login", entityType: "user", entityId: user.id } }).catch(() => {});
  const next = String(form.get("next") ?? "");
  redirect(next.startsWith("/admin") && !next.startsWith("//") ? next : "/admin");
}

export async function signOut() {
  const s = await getSession();
  await destroySession();
  if (s) await db().auditLog.create({ data: { actorId: s.id, actorEmail: s.email, action: "auth.logout", entityType: "user", entityId: s.id } }).catch(() => {});
  redirect("/admin/login");
}

export async function requestReset(_: State, form: FormData): Promise<State> {
  const email = z.string().trim().toLowerCase().email().safeParse(form.get("email"));
  if (!email.success) return { ok: false, message: "Enter a valid email." };
  if (!isMailConfigured()) {
    return { ok: false, message: "Email delivery is not configured on this server. Ask a Super Admin to issue a password reset link from Users & Roles." };
  }
  const { ip } = await clientInfo();
  if (await tooManyAttempts(`reset:${hashIp(ip)}`, 5)) return { ok: false, message: "Too many requests. Try again later." };
  await recordAttempt(`reset:${hashIp(ip)}`, false);
  const user = await db().user.findFirst({ where: { email: email.data, active: true, deletedAt: null } });
  if (user) {
    const link = await issueResetToken(user.id, null);
    await sendMail({ to: user.email, subject: "Reset your Gharo Properties admin password", html: `<p>A password reset was requested for your admin account.</p><p><a href="${escapeHtml(link)}">Set a new password</a> (valid for 1 hour).</p><p>If you did not request this, ignore this email.</p>` });
  }
  return { ok: true, message: "If that email belongs to a staff account, a reset link has been sent." };
}

export async function resetPassword(_: State, form: FormData): Promise<State> {
  const token = String(form.get("token") ?? "");
  const pw = String(form.get("password") ?? "");
  if (pw !== String(form.get("confirm") ?? "")) return { ok: false, message: "Passwords do not match." };
  if (!/^[A-Za-z0-9_-]{30,100}$/.test(token)) return { ok: false, message: "This reset link is invalid." };
  const rec = await db().passwordResetToken.findUnique({ where: { tokenHash: hashToken(token) }, include: { user: true } });
  if (!rec || rec.usedAt || rec.expiresAt.getTime() < Date.now() || !rec.user.active) return { ok: false, message: "This reset link is invalid or has expired. Request a new one." };
  const problem = passwordProblem(pw, rec.user.email);
  if (problem) return { ok: false, message: problem };
  await db().$transaction([
    db().user.update({ where: { id: rec.userId }, data: { passwordHash: await hashPassword(pw), passwordChangedAt: new Date(), failedLogins: 0, lockedUntil: null } }),
    db().passwordResetToken.update({ where: { id: rec.id }, data: { usedAt: new Date() } }),
    db().session.deleteMany({ where: { userId: rec.userId } }),
  ]);
  await db().auditLog.create({ data: { actorId: rec.userId, actorEmail: rec.user.email, action: "auth.password_reset", entityType: "user", entityId: rec.userId } }).catch(() => {});
  redirect("/admin/login?reset=1");
}

export async function changePassword(_: State, form: FormData): Promise<State> {
  const s = await getSession();
  if (!s) return { ok: false, message: "Please sign in again." };
  const current = String(form.get("current") ?? "");
  const pw = String(form.get("password") ?? "");
  if (pw !== String(form.get("confirm") ?? "")) return { ok: false, message: "Passwords do not match." };
  const user = await db().user.findUnique({ where: { id: s.id } });
  if (!user || !(await verifyPassword(current, user.passwordHash))) return { ok: false, message: "Your current password is incorrect." };
  const problem = passwordProblem(pw, user.email);
  if (problem) return { ok: false, message: problem };
  await db().user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(pw), passwordChangedAt: new Date() } });
  await revokeUserSessions(user.id);
  await createSession(user.id); // new session after credential change
  await db().auditLog.create({ data: { actorId: user.id, actorEmail: user.email, action: "auth.password_change", entityType: "user", entityId: user.id } }).catch(() => {});
  return { ok: true, message: "Password changed. All other sessions have been signed out." };
}
