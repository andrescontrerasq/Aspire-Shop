import { crearConexion } from "../src/db/cliente";
import { sembrarCatalogoDeEjemplo } from "../src/catalogo/sembrar";

// Antes de las e2e se siembra el catálogo de ejemplo en la base de pruebas (la misma que usa el
// servidor de las e2e). Las páginas leen la base: sin esto no habría productos.
export default async function preparar() {
  const url = process.env.DATABASE_URL ?? "postgres://tienda:sin-uso@localhost:5433/tienda";
  const { db, cerrar } = crearConexion(url, { maxConexiones: 1 });
  try {
    await sembrarCatalogoDeEjemplo(db);
  } finally {
    await cerrar();
  }
}
