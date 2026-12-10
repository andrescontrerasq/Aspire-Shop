import { AsyncLocalStorage } from "node:async_hooks";
import { and, desc, eq } from "drizzle-orm";
import type { BaseDeDatos } from "@/db/cliente";
import { consentimientos } from "@/db/esquema";
import { VERSION_POLITICA_PRIVACIDAD, type FinalidadConsentimiento } from "./consentimiento";

// Registro de consentimientos (Ley 29733). Solo se agregan filas; la vigente es la más reciente.

/**
 * Lo que la persona marcó al registrarse. La acción de registro lo fija con `run`; el gancho de
 * Better Auth lo lee al crear el cliente para guardar los consentimientos en el mismo momento. Sin
 * este contexto no se crea ninguna cuenta: todo registro lleva su consentimiento.
 */
export const contextoDeRegistro = new AsyncLocalStorage<{ aceptaContacto: boolean }>();

export async function registrarConsentimientosDeAlta(
  db: BaseDeDatos,
  clienteId: string,
  datos: { aceptaContacto: boolean },
  version: string = VERSION_POLITICA_PRIVACIDAD,
): Promise<void> {
  await db.insert(consentimientos).values([
    { clienteId, finalidad: "privacidad", otorgado: true, versionTexto: version },
    {
      clienteId,
      finalidad: "contacto_comercial",
      otorgado: datos.aceptaContacto,
      versionTexto: version,
    },
  ]);
}

export async function consentimientoVigente(
  db: BaseDeDatos,
  clienteId: string,
  finalidad: FinalidadConsentimiento,
): Promise<boolean> {
  const [fila] = await db
    .select({ otorgado: consentimientos.otorgado })
    .from(consentimientos)
    .where(and(eq(consentimientos.clienteId, clienteId), eq(consentimientos.finalidad, finalidad)))
    .orderBy(desc(consentimientos.creadoEn), desc(consentimientos.id))
    .limit(1);
  return fila?.otorgado ?? false;
}
