import { and, eq, isNotNull, sql } from "drizzle-orm";
import { pedidosWeb } from "@/db/esquema";
import type { Transaccion } from "@/eventos/procesar";
import type { Evento } from "../../contratos/esquemas";

// Evento `pedido_anonimizado` del ERP (tienda.md 4.1; clientes.md 14.8, C30): el titular de los datos
// de un pedido pidió borrarlos (Ley 29733). Puede no ser la dueña de la cuenta (una hija que compró
// con el DNI de su mamá), así que la cuenta y sus otros pedidos no se tocan: eso es
// `cliente_anonimizado`. El evento no trae datos personales y aquí no se registra ninguno en logs.

/**
 * `pedidos_web` no guarda nombre, documento, correo, teléfono ni dirección. Lo único que sale de esos
 * datos es la huella de la solicitud, que queda si nunca llegó la respuesta del ERP. Se borra y se
 * conserva lo demás. Un pedido que no existe o ya sin huella no cambia: el evento se acepta igual.
 */
export async function aplicarPedidoAnonimizado(
  tx: Transaccion,
  evento: Extract<Evento, { tipo: "pedido_anonimizado" }>,
): Promise<void> {
  await tx
    .update(pedidosWeb)
    .set({ huellaSolicitud: null, actualizadoEn: sql`now()` })
    .where(
      and(eq(pedidosWeb.pedidoTiendaId, evento.entidad_id), isNotNull(pedidosWeb.huellaSolicitud)),
    );
}
