import { createHash, randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import type { BaseDeDatos } from "@/db/cliente";

// Límite de intentos por correo (ADR 0004 y 0007), además del límite por IP de Better Auth. Ventana
// fija en `limites_auth`. La clave guarda un hash del correo: la tabla no contiene correos.

export function claveDeCorreo(accion: string, correo: string): string {
  const huella = createHash("sha256").update(correo.trim().toLowerCase()).digest("hex");
  return `correo:${accion}:${huella}`;
}

/** Cuenta un intento y dice si todavía está dentro del máximo de la ventana. Atómico. */
export async function registrarIntento(
  db: BaseDeDatos,
  clave: string,
  limite: { max: number; ventanaSegundos: number },
  ahoraMs: number = Date.now(),
): Promise<boolean> {
  const ventanaMs = limite.ventanaSegundos * 1000;
  const filas = await db.execute<{ conteo: number }>(sql`
    insert into limites_auth (id, clave, conteo, ultima_solicitud)
    values (${randomUUID()}, ${clave}, 1, ${ahoraMs})
    on conflict (clave) do update set
      conteo = case when limites_auth.ultima_solicitud <= ${ahoraMs - ventanaMs}
                    then 1 else limites_auth.conteo + 1 end,
      ultima_solicitud = case when limites_auth.ultima_solicitud <= ${ahoraMs - ventanaMs}
                              then ${ahoraMs} else limites_auth.ultima_solicitud end
    returning conteo
  `);
  return Number(filas[0]?.conteo) <= limite.max;
}
