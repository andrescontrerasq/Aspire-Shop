import type { BaseDeDatos } from "./cliente";
import { eventosProcesados } from "./esquema";

/**
 * Registra el evento y devuelve true si es nuevo; false si ya se había procesado.
 * La clave primaria hace que dos entregas simultáneas no se procesen las dos.
 */
export async function registrarEventoSiEsNuevo(
  db: BaseDeDatos,
  evento: { id: string; tipo: string; version: number },
): Promise<boolean> {
  const insertados = await db
    .insert(eventosProcesados)
    .values(evento)
    .onConflictDoNothing({ target: eventosProcesados.id })
    .returning({ id: eventosProcesados.id });
  return insertados.length === 1;
}
