/**
 * Creates (or promotes) a Super Admin in the MySQL database.
 *
 *   npm run admin:create
 *
 * Prompts for email, full name and password (hidden input, typed twice). Nothing is printed or stored
 * in plain text: the password is hashed with Argon2id before it reaches the database.
 * Non-interactive use (CI / SSH without TTY): set ADMIN_EMAIL, ADMIN_NAME and ADMIN_PASSWORD for this one command.
 * There is NO default administrator and no default password.
 */
import { createInterface } from "node:readline";
import { hashPassword, passwordProblem } from "../src/lib/auth/password-core";
import { cliPrisma } from "./lib/db";

function ask(q: string, hidden = false): Promise<string> {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) {
      const out = rl as unknown as { _writeToOutput: (s: string) => void; output: NodeJS.WriteStream };
      out._writeToOutput = (s: string) => {
        if (s.includes(q)) out.output.write(s);
        else if (s === "\r\n" || s === "\n") out.output.write(s);
        else out.output.write("*");
      };
    }
    rl.question(q, (a) => {
      rl.close();
      if (hidden) process.stdout.write("\n");
      resolve(a.trim() === a ? a : a.replace(/[\r\n]+$/, ""));
    });
  });
}

async function main() {
  const interactive = process.stdin.isTTY;
  const email = (process.env.ADMIN_EMAIL ?? (interactive ? await ask("Admin email: ") : "")).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 191) throw new Error("A valid email is required.");
  const fullName = (process.env.ADMIN_NAME ?? (interactive ? await ask("Full name: ") : "")).trim().slice(0, 120);
  let password = process.env.ADMIN_PASSWORD ?? "";
  if (!password) {
    if (!interactive) throw new Error("No TTY: set ADMIN_PASSWORD for this command, or run it in an interactive terminal.");
    password = await ask("Password (min. 12 characters): ", true);
    const again = await ask("Repeat password: ", true);
    if (password !== again) throw new Error("Passwords do not match.");
  }
  const problem = passwordProblem(password, email);
  if (problem) throw new Error(problem);

  const prisma = cliPrisma();
  try {
    const role = await prisma.role.findUnique({ where: { id: "super_admin" } });
    if (!role) throw new Error("Roles are missing. Import database/gharo-properties.sql or run `npm run db:deploy && npm run db:seed` first.");
    const passwordHash = await hashPassword(password);
    const existing = await prisma.user.findUnique({ where: { email } });
    const user = existing
      ? await prisma.user.update({ where: { id: existing.id }, data: { passwordHash, fullName: fullName || existing.fullName, active: true, deletedAt: null, failedLogins: 0, lockedUntil: null, passwordChangedAt: new Date() } })
      : await prisma.user.create({ data: { email, fullName, passwordHash } });
    await prisma.userRole.upsert({ where: { userId_roleId: { userId: user.id, roleId: "super_admin" } }, create: { userId: user.id, roleId: "super_admin" }, update: {} });
    if (existing) await prisma.session.deleteMany({ where: { userId: user.id } });
    await prisma.auditLog.create({ data: { actorEmail: "cli", action: existing ? "user.promote_cli" : "user.create_cli", entityType: "user", entityId: user.id, details: { email } } });
    console.log(`✓ ${email} is ${existing ? "now" : "created as"} a Super Admin. Sign in at /admin/login.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error("✗", e instanceof Error ? e.message : e);
  process.exit(1);
});
