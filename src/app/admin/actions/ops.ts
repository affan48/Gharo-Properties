"use server";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { requireAction } from "@/lib/admin/auth";
import { audit } from "@/lib/admin/audit";
import { ok, run, type ActionResult } from "@/lib/admin/result";
import { MEDIA_CATEGORIES } from "@/lib/admin/media";
import { hashPassword } from "@/lib/auth/password";
import { revokeUserSessions } from "@/lib/auth/session";
import { removeFile } from "@/lib/media/storage";
import { escapeHtml, isMailConfigured, sendMail } from "@/lib/mail";
import { issueResetToken } from "@/lib/auth/reset";

/* ------------------------------ media ------------------------------ */

export async function updateMedia(id: string, input: { alt: string; title: string; category: string }): Promise<ActionResult> {
  return run(async () => {
    const { staff, db } = await requireAction("media");
    const v = z.object({ alt: z.string().max(300), title: z.string().max(200), category: z.enum(MEDIA_CATEGORIES) }).parse(input);
    await db.mediaAsset.update({ where: { id }, data: v });
    await audit(db, staff, "media.update", "media", id);
    return ok("Media details saved.");
  });
}

/** Deletion is blocked while any page, listing, setting or location still references the file. */
export async function deleteMedia(id: string): Promise<ActionResult> {
  return run(async () => {
    const { staff, db } = await requireAction("media");
    const m = await db.mediaAsset.findUniqueOrThrow({ where: { id }, include: { references: { select: { entityType: true } } } });
    const refs = m.references.length;
    if (refs > 0) {
      const where = [...new Set(m.references.map((r) => r.entityType.replace(/_/g, " ")))].join(", ");
      throw new Error(`This file is still used in ${refs} place${refs > 1 ? "s" : ""} (${where}). Replace or remove those references first.`);
    }
    await db.mediaAsset.delete({ where: { id } });
    await removeFile(m.storagePath);
    for (const u of Object.values((m.variants ?? {}) as Record<string, string>)) if (typeof u === "string" && u.startsWith("/media/")) await removeFile(u.slice(7));
    await audit(db, staff, "media.delete", "media", id, { path: m.storagePath });
    return ok("File deleted.");
  });
}

/* ------------------------------ enquiries ------------------------------ */

const ENQ_STATUS = ["new", "contacted", "qualified", "site_visit_scheduled", "closed", "archived"] as const;

export async function updateEnquiry(id: string, patch: { status?: string; is_read?: boolean; assigned_to?: string | null }): Promise<ActionResult> {
  return run(async () => {
    const { staff, db } = await requireAction("enquiries");
    const v = z.object({ status: z.enum(ENQ_STATUS).optional(), is_read: z.boolean().optional(), assigned_to: z.string().uuid().nullable().optional() }).parse(patch);
    const cur = await db.enquiry.findUniqueOrThrow({ where: { id }, select: { assignedTo: true } });
    if (v.assigned_to) {
      const u = await db.user.findFirst({ where: { id: v.assigned_to, active: true, deletedAt: null }, select: { id: true } });
      if (!u) throw new Error("That staff member is not active.");
    }
    await db.$transaction(async (tx) => {
      await tx.enquiry.update({ where: { id }, data: { status: v.status, isRead: v.is_read, assignedTo: v.assigned_to } });
      if (v.assigned_to !== undefined && v.assigned_to !== cur.assignedTo) await tx.enquiryAssignment.create({ data: { enquiryId: id, userId: v.assigned_to, assignedBy: staff.id } });
    });
    await audit(db, staff, "enquiry.update", "enquiry", id, v);
    return ok("Enquiry updated.");
  });
}

export async function addEnquiryNote(id: string, body: string): Promise<ActionResult> {
  return run(async () => {
    const { staff, db } = await requireAction("enquiries");
    const text = z.string().trim().min(1, "Write a note first.").max(4000).parse(body);
    await db.enquiryNote.create({ data: { enquiryId: id, authorId: staff.id, body: text } });
    await audit(db, staff, "enquiry.note", "enquiry", id);
    return ok("Note added (internal only).");
  });
}

/* ------------------------------ users & roles ------------------------------ */

const ROLE = z.enum(["super_admin", "content_manager", "property_manager", "enquiry_manager"]);

/** Creates a staff account WITHOUT a usable password and returns a one-time set-password link (1 hour). */
export async function createUser(input: { email: string; fullName: string; role: string }): Promise<ActionResult<{ link: string; emailed: boolean }>> {
  return run(async () => {
    const { staff, db } = await requireAction("users");
    const v = z.object({ email: z.string().trim().toLowerCase().email().max(191), fullName: z.string().trim().max(120), role: ROLE }).parse(input);
    if (await db.user.findUnique({ where: { email: v.email } })) throw new Error("A user with that email already exists.");
    // random, never-disclosed password: the account is unusable until the set-password link is used
    const user = await db.user.create({ data: { email: v.email, fullName: v.fullName, passwordHash: await hashPassword(randomBytes(32).toString("base64url")), roles: { create: { roleId: v.role } } } });
    const link = await issueResetToken(user.id, staff.id);
    let emailed = false;
    if (isMailConfigured()) {
      const r = await sendMail({ to: v.email, subject: "Your Gharo Properties admin account", html: `<p>An admin account was created for you.</p><p><a href="${escapeHtml(link)}">Set your password</a> (link valid for 1 hour).</p>` });
      emailed = r.ok;
    }
    await audit(db, staff, "user.create", "user", user.id, { email: v.email, role: v.role, emailed });
    return ok(emailed ? `Account created — a set-password link was emailed to ${v.email}.` : "Account created. Copy the one-time set-password link below and send it to the user securely.", { link, emailed });
  });
}

/** Super Admin-assisted recovery: one-time reset link for another user (works without SMTP). */
export async function issueUserResetLink(id: string): Promise<ActionResult<{ link: string }>> {
  return run(async () => {
    const { staff, db } = await requireAction("users");
    const u = await db.user.findFirstOrThrow({ where: { id, deletedAt: null } });
    await db.passwordResetToken.updateMany({ where: { userId: id, usedAt: null }, data: { usedAt: new Date() } }); // invalidate older links
    const link = await issueResetToken(u.id, staff.id);
    await audit(db, staff, "user.reset_link", "user", id, { email: u.email });
    return ok("One-time reset link created (valid 1 hour). Send it to the user securely.", { link });
  });
}

export async function updateUser(id: string, patch: { role?: string | null; active?: boolean; full_name?: string }): Promise<ActionResult> {
  return run(async () => {
    const { staff, db } = await requireAction("users");
    const v = z.object({ role: ROLE.nullable().optional(), active: z.boolean().optional(), full_name: z.string().max(120).optional() }).parse(patch);
    if (id === staff.id && (v.role !== undefined || v.active === false)) throw new Error("You cannot change your own role or deactivate yourself.");
    const target = await db.user.findUniqueOrThrow({ where: { id }, include: { roles: true } });
    const isSuper = target.roles.some((r) => r.roleId === "super_admin");
    if (isSuper && ((v.role !== undefined && v.role !== "super_admin") || v.active === false)) {
      const others = await db.user.count({ where: { id: { not: id }, active: true, deletedAt: null, roles: { some: { roleId: "super_admin" } } } });
      if (others === 0) throw new Error("Keep at least one active Super Admin.");
    }
    await db.$transaction(async (tx) => {
      await tx.user.update({ where: { id }, data: { active: v.active, fullName: v.full_name, ...(v.active === true ? { failedLogins: 0, lockedUntil: null } : {}) } });
      if (v.role !== undefined) {
        await tx.userRole.deleteMany({ where: { userId: id } });
        if (v.role) await tx.userRole.create({ data: { userId: id, roleId: v.role } });
      }
    });
    // role changes and deactivation take effect immediately
    if (v.active === false || v.role !== undefined) await revokeUserSessions(id);
    await audit(db, staff, "user.update", "user", id, v);
    return ok("User updated.");
  });
}
