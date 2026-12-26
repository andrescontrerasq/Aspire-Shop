import { createHash, randomUUID } from "node:crypto";
import { and, eq, gt, inArray, lte } from "drizzle-orm";
import type { BaseDeDatos } from "@/db/cliente";
import { clientesWeb, pedidosWeb } from "@/db/esquema";

// Registro de los pedidos web en la base de la tienda. Toda función recibe el id de la cuenta que
// sale de la sesión y lo pone en cada consulta.

/** La reserva del ERP (pedido-web.md, regla 6): tope de vigencia cuando no dijo cuándo vence. */
const RESERVA_MS = 30 * 60_000;

export type Intento =
  | { estado: "por_enviar"; pedidoTiendaId: string; clave: string; consentimientoEn: Date }
  | { estado: "pedido_vigente"; numero: string; venceEn: Date };

/** JSON con las claves ordenadas: el mismo contenido da la misma huella. */
function canonico(valor: unknown): string {
  if (Array.isArray(valor)) return `[${valor.map(canonico).join(",")}]`;
  if (valor !== null && typeof valor === "object") {
    const campos = Object.entries(valor)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([k, v]) => `${JSON.stringify(k)}:${canonico(v)}`);
    return `{${campos.join(",")}}`;
  }
  return JSON.stringify(valor);
}

/**
 * Deja escrito, antes de llamar al ERP, con qué identificador y clave va la solicitud. La misma
 * solicitud sin respuesta repite clave y fecha de consentimiento; si cambió algo, va otra clave con
 * el mismo `pedido_tienda_id` (así el ERP no abre un segundo pedido).
 */
export async function prepararIntento(
  db: BaseDeDatos,
  clienteId: string,
  contenido: unknown,
  ahora: Date,
): Promise<Intento> {
  const huella = createHash("sha256").update(canonico(contenido)).digest("hex");
  return db.transaction(async (tx) => {
    // Serializa los envíos de una misma cuenta.
    await tx
      .select({ id: clientesWeb.id })
      .from(clientesWeb)
      .where(eq(clientesWeb.id, clienteId))
      .for("update");
    await tx
      .update(pedidosWeb)
      .set({ estado: "vencido", actualizadoEn: ahora })
      .where(
        and(
          eq(pedidosWeb.clienteId, clienteId),
          eq(pedidosWeb.estado, "esperando_pago"),
          lte(pedidosWeb.venceEn, ahora),
        ),
      );
    const [abierto] = await tx
      .select()
      .from(pedidosWeb)
      .where(
        and(
          eq(pedidosWeb.clienteId, clienteId),
          inArray(pedidosWeb.estado, ["por_enviar", "esperando_pago"]),
        ),
      );
    if (abierto?.estado === "esperando_pago") {
      return { estado: "pedido_vigente", numero: abierto.numero!, venceEn: abierto.venceEn! };
    }
    if (abierto && abierto.huellaSolicitud === huella) {
      return {
        estado: "por_enviar",
        pedidoTiendaId: abierto.pedidoTiendaId,
        clave: abierto.claveIdempotencia,
        consentimientoEn: abierto.consentimientoEn,
      };
    }
    const valores = {
      claveIdempotencia: randomUUID(),
      huellaSolicitud: huella,
      consentimientoEn: ahora,
      actualizadoEn: ahora,
    };
    const [fila] = abierto
      ? await tx
          .update(pedidosWeb)
          .set(valores)
          .where(eq(pedidosWeb.pedidoTiendaId, abierto.pedidoTiendaId))
          .returning({ id: pedidosWeb.pedidoTiendaId })
      : await tx
          .insert(pedidosWeb)
          .values({ ...valores, clienteId, creadoEn: ahora })
          .returning({ id: pedidosWeb.pedidoTiendaId });
    return {
      estado: "por_enviar",
      pedidoTiendaId: fila!.id,
      clave: valores.claveIdempotencia,
      consentimientoEn: ahora,
    };
  });
}

/** El ERP tiene el pedido. Repetirlo no cambia nada. */
export async function registrarCreado(
  db: BaseDeDatos,
  clienteId: string,
  pedidoTiendaId: string,
  numero: string,
  venceEn: Date | null,
  ahora: Date,
): Promise<void> {
  await db
    .update(pedidosWeb)
    .set({
      estado: "esperando_pago",
      numero,
      venceEn: venceEn ?? new Date(ahora.getTime() + RESERVA_MS),
      huellaSolicitud: null,
      actualizadoEn: ahora,
    })
    .where(
      and(
        eq(pedidosWeb.pedidoTiendaId, pedidoTiendaId),
        eq(pedidosWeb.clienteId, clienteId),
        eq(pedidosWeb.estado, "por_enviar"),
      ),
    );
}

/** El ERP rechazó y recordará esa respuesta para esa clave: la próxima vez va otra. */
export async function descartarClave(
  db: BaseDeDatos,
  clienteId: string,
  pedidoTiendaId: string,
  clave: string,
): Promise<void> {
  await db
    .update(pedidosWeb)
    .set({ claveIdempotencia: randomUUID(), huellaSolicitud: null })
    .where(
      and(
        eq(pedidosWeb.pedidoTiendaId, pedidoTiendaId),
        eq(pedidosWeb.clienteId, clienteId),
        eq(pedidosWeb.claveIdempotencia, clave),
        eq(pedidosWeb.estado, "por_enviar"),
      ),
    );
}

/** El pedido reservado que aún espera el pago, o `null`. */
export async function pedidoVigente(
  db: BaseDeDatos,
  clienteId: string,
  ahora: Date,
): Promise<{ numero: string; venceEn: Date } | null> {
  const [fila] = await db
    .select({ numero: pedidosWeb.numero, venceEn: pedidosWeb.venceEn })
    .from(pedidosWeb)
    .where(
      and(
        eq(pedidosWeb.clienteId, clienteId),
        eq(pedidosWeb.estado, "esperando_pago"),
        gt(pedidosWeb.venceEn, ahora),
      ),
    );
  return fila ? { numero: fila.numero!, venceEn: fila.venceEn! } : null;
}

export async function esPedidoPropio(
  db: BaseDeDatos,
  clienteId: string,
  numero: string,
): Promise<boolean> {
  const filas = await db
    .select({ numero: pedidosWeb.numero })
    .from(pedidosWeb)
    .where(and(eq(pedidosWeb.clienteId, clienteId), eq(pedidosWeb.numero, numero)));
  return filas.length > 0;
}

export async function registrarCierre(
  db: BaseDeDatos,
  clienteId: string,
  numero: string,
  estado: "cancelado" | "vencido",
): Promise<void> {
  await db
    .update(pedidosWeb)
    .set({ estado, actualizadoEn: new Date() })
    .where(and(eq(pedidosWeb.clienteId, clienteId), eq(pedidosWeb.numero, numero)));
}
