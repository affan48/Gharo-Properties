import "server-only";
import { revalidatePath, revalidateTag } from "next/cache";
import { db } from "@/lib/db";
import type { Staff } from "./auth";

export async function audit(_unused: unknown, staff: Staff, action: string, entityType: string, entityId = "", details: Record<string, unknown> = {}) {
  try {
    await db().auditLog.create({ data: { actorId: staff.id, actorEmail: staff.email, action, entityType, entityId: String(entityId).slice(0, 191), details: JSON.parse(JSON.stringify(details)) } });
  } catch (e) {
    console.warn("[audit] failed:", (e as Error).message);
  }
}

/** Makes published changes visible immediately on the public site (no rebuild or redeploy). */
export function invalidate(...tags: string[]) {
  for (const t of tags) revalidateTag(t, { expire: 0 });
  revalidatePath("/", "layout");
}
