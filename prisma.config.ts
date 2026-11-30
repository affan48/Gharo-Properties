import "dotenv/config";
import { config as load } from "dotenv";
import { defineConfig } from "prisma/config";

// Prisma 7 does not read .env automatically. Local values live in .env.local (git-ignored).
load({ path: ".env.local", override: false });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env.DATABASE_URL ?? "",
    // Only used by `prisma migrate dev` locally. On cPanel use `prisma migrate deploy` (no shadow DB needed).
    shadowDatabaseUrl: process.env.SHADOW_DATABASE_URL || undefined,
  },
});
