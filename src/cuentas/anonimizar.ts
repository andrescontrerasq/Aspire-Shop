import { eq, like, or } from "drizzle-orm";
import { clientesWeb, limitesAuth, verificaciones } from "@/db/esquema";
import type { Transaccion } from "@/eventos/procesar";
import type { Evento } from "../../contratos/esquemas";
import { patronDeClavesDeCorreo } from "./limite-intentos";

// Evento `cliente_anonimizado` del ERP (tienda.md 4.1; clientes.md sección 14, C10 y CA-P5): el
// titular ejerció su derecho de cancelación (Ley 29733) y la tienda borra su cuenta y sus datos.
// `entidad_id` es el id de la cuenta de la tienda (`cliente_web_id`). El evento no trae datos
// personales y aquí no se registra ninguno en logs.

export type ResultadoAnonimizacion = "borrada" | "inexistente";

/**
 * Borra la cuenta y todo lo que la tienda guarda de esa persona, en la transacción del evento:
 * - `clientes_web` (nombre, correo) y en cascada sus sesiones (queda fuera de la tienda), su acceso
 *   (contraseña), consentimientos, direcciones, favoritos y perfil (documento);
 * - los enlaces de recuperación pendientes (`verificaciones`, por id o por correo);
 * - los contadores de intentos por correo (`limites_auth`, guardan una huella del correo).
 * Si la cuenta no existe (ya se borró, o nunca existió) no hace nada: el evento se acepta igual.
 */
export async function anonimizarCuenta(
  tx: Transaccion,
  clienteId: string,
): Promise<ResultadoAnonimizacion> {
  const [cuenta] = await tx
    .select({ correo: clientesWeb.email })
    .from(clientesWeb)
    .where(eq(clientesWeb.id, clienteId))
    .for("update");
  if (!cuenta) return "inexistente";

  await tx
    .delete(verificaciones)
    .where(or(eq(verificaciones.value, clienteId), eq(verificaciones.identifier, cuenta.correo)));
  await tx.delete(limitesAuth).where(like(limitesAuth.key, patronDeClavesDeCorreo(cuenta.correo)));
  await tx.delete(clientesWeb).where(eq(clientesWeb.id, clienteId));
  return "borrada";
}

export async function aplicarClienteAnonimizado(
  tx: Transaccion,
  evento: Extract<Evento, { tipo: "cliente_anonimizado" }>,
): Promise<void> {
  await anonimizarCuenta(tx, evento.entidad_id);
}
