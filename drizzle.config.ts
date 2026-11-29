import { defineConfig } from "drizzle-kit";

try {
  process.loadEnvFile(".env");
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
}

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/esquema.ts",
  // Nunca se edita una migración ya aplicada: siempre una nueva (CLAUDE.md, regla 8).
  out: "./src/db/migraciones",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
  strict: true,
  verbose: true,
});
