// Static check: every Server Action calls requireAction() (except the sign-in / reset flows, which
// do their own checks) and every admin API route calls apiStaff().   node scripts/authz-audit.mjs
import fs from "node:fs";
import path from "node:path";

const AUTH_FLOWS = new Set(["signIn", "signOut", "requestReset", "resetPassword", "changePassword"]);
const bad = [];
let actions = 0;
const actionDir = "src/app/admin/actions";
for (const f of fs.readdirSync(actionDir)) {
  const s = fs.readFileSync(path.join(actionDir, f), "utf8");
  if (!s.startsWith('"use server"')) continue;
  // non-exported helpers that perform the check themselves (e.g. patchSettings)
  const guardedHelpers = [...s.matchAll(/\n(?:async )?function (\w+)\([^]*?(?=\n(?:export |async function |function |const ))/g)].filter((m) => /requireAction\(/.test(m[0])).map((m) => m[1]);
  for (const part of s.split(/export async function /).slice(1)) {
    actions++;
    const name = part.match(/^\w+/)[0];
    const body = part.split(/\nexport /)[0];
    const viaHelper = guardedHelpers.some((h) => new RegExp(`\\b${h}\\(`).test(body));
    if (!/requireAction\(/.test(body) && !viaHelper && !AUTH_FLOWS.has(name)) bad.push(`${f}:${name}`);
  }
}
const routes = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name === "route.ts") routes.push(p);
  }
})("src/app/api/admin");
for (const r of routes) if (!/apiStaff\(/.test(fs.readFileSync(r, "utf8"))) bad.push(r.split(path.sep).join("/"));
// "use server" must only appear in the actions folder (anything else would expose unguarded actions)
const stray = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { if (e.name !== "generated") walk(p); }
    else if (/\.(ts|tsx)$/.test(e.name) && !p.includes(path.join("app", "admin", "actions")) && /^["']use server["']/m.test(fs.readFileSync(p, "utf8"))) stray.push(p);
  }
})("src");
console.log(`${actions} server actions, ${routes.length} admin API routes checked`);
if (stray.length) console.log("FAIL  'use server' outside actions folder:", stray.join(", "));
if (bad.length) console.log("FAIL  unguarded:", bad.join(", "));
else console.log("PASS  every server action and admin API route enforces a server-side permission check");
process.exit(bad.length || stray.length ? 1 : 0);
