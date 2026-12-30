import { existsSync } from "node:fs";
import { defineConfig } from "prisma/config";

// The Prisma command line does not read .env files by itself. A variable that is already set wins.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  // Absent while generating the client, which needs no database.
  datasource: { url: process.env.DATABASE_URL ?? "" },
});
