/**
 * Starts the portable local MariaDB used for development and tests (.devdb/, gitignored).
 * Optional helper — any local MySQL 8 / MariaDB 10.6+ works; just point DATABASE_URL at it.
 *   npm run devdb:start
 */
import { spawn } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";

const root = path.resolve(".devdb");
const dist = existsSync(root) ? readdirSync(root).find((d) => d.startsWith("mariadb-")) : null;
const ini = path.join(root, "data", "my.ini");
if (!dist || !existsSync(ini)) {
  console.error("No portable MariaDB found in .devdb/. See LOCAL-DEVELOPMENT.md (or use any local MySQL/MariaDB server).");
  process.exit(1);
}
const bin = path.join(root, dist, "bin", process.platform === "win32" ? "mariadbd.exe" : "mariadbd");
const p = spawn(bin, [`--defaults-file=${ini}`, "--console"], { stdio: "inherit" });
p.on("exit", (code) => process.exit(code ?? 0));
for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => p.kill(s));
