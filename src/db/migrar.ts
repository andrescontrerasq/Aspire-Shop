import path from "node:path";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { crearConexion } from "./cliente";

try {
  process.loadEnvFile(".env");
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
}

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("Falta DATABASE_URL");
  process.exit(1);
}

const { db, cerrar } = crearConexion(url, { maxConexiones: 1 });
try {
  await migrate(db, { migrationsFolder: path.join(import.meta.dirname, "migraciones") });
  console.log("Migraciones aplicadas");
} finally {
  await cerrar();
}
