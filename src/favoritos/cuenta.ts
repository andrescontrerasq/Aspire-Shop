import { and, desc, eq, inArray, sql } from "drizzle-orm";
import type { BaseDeDatos } from "@/db/cliente";
import { favoritos } from "@/db/esquema";
import { MAX_FAVORITOS } from "./lista";

// Favoritos de la cuenta. Toda función recibe el id de la cliente que sale de la sesión y lo pone en
// cada consulta: nadie alcanza los favoritos de otra persona (ADR 0004 y 0007).

export async function listarFavoritos(db: BaseDeDatos, clienteId: string): Promise<string[]> {
  const filas = await db
    .select({ codigo: favoritos.codigo })
    .from(favoritos)
    .where(eq(favoritos.clienteId, clienteId))
    .orderBy(desc(favoritos.orden));
  return filas.map((fila) => fila.codigo);
}

/**
 * Suma los productos (el más reciente primero) y devuelve los que no cupieron. Los ya guardados no
 * se mueven. Si falta lugar, salen los retirados del catálogo: no se ven, así que nadie podría
 * quitarlos.
 */
export async function guardarFavoritos(
  db: BaseDeDatos,
  clienteId: string,
  codigos: readonly string[],
  enVenta: (codigo: string) => boolean,
): Promise<string[]> {
  return db.transaction(async (tx) => {
    // Serializa las altas de una misma cliente: el límite se comprueba dentro de la transacción.
    await tx.execute(sql`select id from clientes_web where id = ${clienteId} for update`);
    const filas = await tx
      .select({ codigo: favoritos.codigo })
      .from(favoritos)
      .where(eq(favoritos.clienteId, clienteId));
    const guardados = new Set(filas.map((fila) => fila.codigo));
    const nuevos = [...new Set(codigos)].filter((codigo) => !guardados.has(codigo));

    let lugares = MAX_FAVORITOS - guardados.size;
    if (nuevos.length > lugares) {
      const retirados = [...guardados].filter((codigo) => !enVenta(codigo));
      if (retirados.length > 0) {
        await tx
          .delete(favoritos)
          .where(and(eq(favoritos.clienteId, clienteId), inArray(favoritos.codigo, retirados)));
        lugares += retirados.length;
      }
    }
    // El más reciente se inserta al final: así queda con el `orden` mayor.
    const entran = nuevos.slice(0, lugares).reverse();
    if (entran.length > 0) {
      await tx.insert(favoritos).values(entran.map((codigo) => ({ clienteId, codigo })));
    }
    return nuevos.slice(lugares);
  });
}

export async function quitarFavorito(
  db: BaseDeDatos,
  clienteId: string,
  codigo: string,
): Promise<void> {
  await db
    .delete(favoritos)
    .where(and(eq(favoritos.clienteId, clienteId), eq(favoritos.codigo, codigo)));
}
