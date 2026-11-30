import { ZodError } from "zod";
import { ActionError } from "./auth";

export type ActionResult<T = unknown> = { ok: true; message: string; data?: T } | { ok: false; message: string; errors?: Record<string, string> };

export const ok = <T>(message: string, data?: T): ActionResult<T> => ({ ok: true, message, data });

/** Wraps a server action body: maps auth, validation and database errors to safe messages. */
export async function run<T>(fn: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof ActionError) return { ok: false, message: e.message };
    if (e instanceof ZodError) {
      const errors: Record<string, string> = {};
      e.issues.forEach((i) => {
        const k = i.path.join(".") || "form";
        if (!errors[k]) errors[k] = i.message;
      });
      return { ok: false, message: "Please correct the highlighted fields.", errors };
    }
    const msg = (e as { message?: string })?.message ?? "Unexpected error";
    if ((e as { digest?: string })?.digest?.startsWith("NEXT_REDIRECT")) throw e;
    console.error("[admin action]", msg);
    const code = (e as { code?: string })?.code;
    if (code === "P2002" || /Duplicate entry/.test(msg)) return { ok: false, message: "That value is already in use (must be unique)." };
    if (code === "P2003" || /foreign key constraint/i.test(msg)) return { ok: false, message: "This record is linked to other records (or a linked record no longer exists)." };
    if (code === "P2025") return { ok: false, message: "The record no longer exists. Refresh and try again." };
    if (code === "P2000" || /Data too long/.test(msg)) return { ok: false, message: "A value is too long for its field." };
    if (/^P\d{4}$/.test(code ?? "") || /prisma|ECONNREFUSED|ER_/i.test(msg)) return { ok: false, message: "The database could not complete this change. Please try again." };
    return { ok: false, message: msg.slice(0, 200) };
  }
}

