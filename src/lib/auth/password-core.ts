import { argon2id, argon2Verify } from "hash-wasm";
import { randomBytes } from "node:crypto";

/**
 * (No "server-only" import so CLI scripts can share it.)
 * Argon2id password hashing (WebAssembly implementation — no native build step, portable to cPanel).
 * Parameters follow OWASP guidance: 19 MiB memory, 2 iterations, 1 lane.
 */
const PARAMS = { parallelism: 1, iterations: 2, memorySize: 19_456, hashLength: 32 } as const;

export async function hashPassword(password: string) {
  return argon2id({ ...PARAMS, password, salt: randomBytes(16), outputType: "encoded" });
}

export async function verifyPassword(password: string, encoded: string) {
  try {
    return await argon2Verify({ password, hash: encoded });
  } catch {
    return false;
  }
}

/** Minimum policy: 12+ characters, not trivially repetitive. */
export function passwordProblem(pw: string, email = ""): string | null {
  if (pw.length < 12) return "Use at least 12 characters.";
  if (pw.length > 200) return "Password is too long.";
  if (/^(.)\1+$/.test(pw)) return "Password is too repetitive.";
  if (email && pw.toLowerCase().includes(email.split("@")[0].toLowerCase()) && email.split("@")[0].length > 3) return "Password must not contain your email name.";
  return null;
}

/** Spend comparable time when the user does not exist (prevents account enumeration by timing). */
export async function dummyVerify() {
  await argon2id({ ...PARAMS, password: "dummy-password-for-timing", salt: randomBytes(16), outputType: "hex" });
}
