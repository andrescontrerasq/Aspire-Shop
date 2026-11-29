import { crearConexion } from "@/db/cliente";
import { sembrarCatalogoDeEjemplo } from "./sembrar";

// `pnpm db:sembrar`: llena la base local con el catálogo de EJEMPLO. Borra el catálogo existente,
// por eso se niega a correr en producción.

try {
  process.loadEnvFile(".env");
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
}

if (process.env.NODE_ENV === "production") {
  console.error("db:sembrar borra el catálogo y no se corre en producción.");
  process.exit(1);
}
const url = process.env.DATABASE_URL;
if (!url) {
  console.error("Falta DATABASE_URL");
  process.exit(1);
}

const { db, cerrar } = crearConexion(url, { maxConexiones: 1 });
try {
  const cantidad = await sembrarCatalogoDeEjemplo(db);
  console.log(`Catálogo de ejemplo sembrado (${String(cantidad)} eventos)`);
} finally {
  await cerrar();
}
