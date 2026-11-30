import "server-only";
import { db } from "@/lib/db";

/**
 * MySQL-backed attempt limiting (no Redis needed on shared hosting).
 * Keys: "email:<address>" and "ip:<hash>". Failures inside the window — since the key's last successful
 * sign-in — count toward the limit.
 */
const WINDOW_MS = 15 * 60 * 1000;

export async function tooManyAttempts(key: string, limit: number) {
  const windowStart = new Date(Date.now() - WINDOW_MS);
  const lastOk = await db().loginAttempt.findFirst({ where: { key, success: true, createdAt: { gte: windowStart } }, orderBy: { createdAt: "desc" }, select: { createdAt: true } });
  const n = await db().loginAttempt.count({ where: { key, success: false, createdAt: { gt: lastOk?.createdAt ?? windowStart } } });
  return n >= limit;
}

export async function recordAttempt(key: string, success: boolean) {
  await db().loginAttempt.create({ data: { key: key.slice(0, 191), success } });
  if (Math.random() < 0.05) await db().loginAttempt.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 24 * 60 * 60 * 1000) } } });
}

/** Generic in-process limiter for public endpoints (enquiries, uploads). */
const buckets = new Map<string, number[]>();
export function hit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const list = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  list.push(now);
  buckets.set(key, list);
  if (buckets.size > 5000) for (const [k, v] of buckets) if (!v.some((t) => now - t < windowMs)) buckets.delete(k);
  return list.length > limit;
}
