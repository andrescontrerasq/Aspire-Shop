import { sql } from "drizzle-orm";
import type { BaseDeDatos } from "@/db/cliente";
import { eventosProcesados, versionesEntidad } from "@/db/esquema";
import type { Evento } from "../../contratos/esquemas";

export type Transaccion = Parameters<Parameters<BaseDeDatos["transaction"]>[0]>[0];

export type EstadoEvento = "procesado" | "repetido" | "ignorado";

/**
 * Aplica un evento ya verificado (firma y esquema) de forma idempotente (spec 4.4):
 * - mismo `id`: `repetido`, no se hace nada;
 * - `version` menor o igual a la última de (tipo, entidad): `ignorado`;
 * - si no: `procesado` y se llama a `aplicar` dentro de la misma transacción.
 * Si `aplicar` falla, nada queda marcado y el ERP puede reintentar.
 */
export async function procesarEvento(
  db: BaseDeDatos,
  sobre: Evento,
  aplicar: (tx: Transaccion, sobre: Evento) => Promise<void> = async () => {},
): Promise<EstadoEvento> {
  const version = BigInt(sobre.version);
  return db.transaction(async (tx) => {
    const nuevo = await tx
      .insert(eventosProcesados)
      .values({ id: sobre.id, tipo: sobre.tipo, entidadId: sobre.entidad_id, version })
      .onConflictDoNothing({ target: eventosProcesados.id })
      .returning({ id: eventosProcesados.id });
    if (nuevo.length === 0) return "repetido";

    // El upsert toma el candado de la fila: dos versiones simultáneas de la misma entidad se serializan.
    const vigente = await tx
      .insert(versionesEntidad)
      .values({ tipo: sobre.tipo, entidadId: sobre.entidad_id, version })
      .onConflictDoUpdate({
        target: [versionesEntidad.tipo, versionesEntidad.entidadId],
        set: { version, actualizadoEn: sql`now()` },
        setWhere: sql`${versionesEntidad.version} < excluded.version`,
      })
      .returning({ tipo: versionesEntidad.tipo });
    if (vigente.length === 0) return "ignorado";

    await aplicar(tx, sobre);
    return "procesado";
  });
}
