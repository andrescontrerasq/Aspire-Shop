import { createHash, randomUUID } from "node:crypto";
import { and, eq, gt, inArray, isNull, lte, ne, notInArray } from "drizzle-orm";
import type { BaseDeDatos } from "@/db/cliente";
import { clientesWeb, pedidosWeb } from "@/db/esquema";

// Registro de los pedidos web en la base de la tienda. Toda función recibe el id de la cuenta que
// sale de la sesión y lo pone en cada consulta.

/** La reserva del ERP (pedido-web.md, regla 6): tope de vigencia cuando no dijo cuándo vence. */
const RESERVA_MS = 30 * 60_000;
/**
 * Cuánto se espera al ERP antes de permitir otro pedido. Lo normal son segundos; si pasa más, el pago
 * quedó en revisión y no debe impedir comprar.
 */
const PAGO_EN_PROCESO_MS = 30 * 60_000;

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
    const [enProceso] = await tx
      .select({ numero: pedidosWeb.numero, venceEn: pedidosWeb.venceEn })
      .from(pedidosWeb)
      .where(pagoEnProceso(clienteId, ahora));
    if (enProceso) {
      return { estado: "pedido_vigente", numero: enProceso.numero!, venceEn: enProceso.venceEn! };
    }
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

/** El pago aprobado que el ERP aún no confirma ni descarta. */
const pagoEnProceso = (clienteId: string, ahora: Date) =>
  and(
    eq(pedidosWeb.clienteId, clienteId),
    inArray(pedidosWeb.estado, ["esperando_pago", "vencido"]),
    gt(pedidosWeb.pagoEnviadoEn, new Date(ahora.getTime() - PAGO_EN_PROCESO_MS)),
  );

export type PedidoVigente = { numero: string; venceEn: Date; pagoEnProceso?: true };

/** El pedido con un pago en proceso o, si no hay, el reservado que aún lo espera. */
export async function pedidoVigente(
  db: BaseDeDatos,
  clienteId: string,
  ahora: Date,
): Promise<PedidoVigente | null> {
  const campos = { numero: pedidosWeb.numero, venceEn: pedidosWeb.venceEn };
  const [enProceso] = await db
    .select(campos)
    .from(pedidosWeb)
    .where(pagoEnProceso(clienteId, ahora));
  if (enProceso) {
    return { numero: enProceso.numero!, venceEn: enProceso.venceEn!, pagoEnProceso: true };
  }
  const [fila] = await db
    .select(campos)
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

export async function pedidoPropio(
  db: BaseDeDatos,
  clienteId: string,
  numero: string,
): Promise<{ estado: string; pagoEnviadoEn: Date | null } | null> {
  const [fila] = await db
    .select({ estado: pedidosWeb.estado, pagoEnviadoEn: pedidosWeb.pagoEnviadoEn })
    .from(pedidosWeb)
    .where(and(eq(pedidosWeb.clienteId, clienteId), eq(pedidosWeb.numero, numero)));
  return fila ?? null;
}

/** El primero manda: repetir la respuesta no alarga el tiempo en proceso. */
export async function registrarPagoEnviado(
  db: BaseDeDatos,
  clienteId: string,
  numero: string,
  ahora: Date,
): Promise<void> {
  await db
    .update(pedidosWeb)
    .set({ pagoEnviadoEn: ahora, actualizadoEn: ahora })
    .where(
      and(
        eq(pedidosWeb.clienteId, clienteId),
        eq(pedidosWeb.numero, numero),
        isNull(pedidosWeb.pagoEnviadoEn),
      ),
    );
}

/**
 * Guarda el estado que dijo el ERP. Un pedido vencido o cancelado puede pasar a pagado (pago tardío);
 * uno pagado solo cambia si el ERP lo despacha o lo cancela.
 */
export async function registrarCierre(
  db: BaseDeDatos,
  clienteId: string,
  numero: string,
  estado: "pagado" | "despachado" | "cancelado" | "vencido",
): Promise<void> {
  await db
    .update(pedidosWeb)
    .set({ estado, actualizadoEn: new Date() })
    .where(
      and(
        eq(pedidosWeb.clienteId, clienteId),
        eq(pedidosWeb.numero, numero),
        ne(pedidosWeb.estado, estado),
        ...(estado === "vencido" ? [notInArray(pedidosWeb.estado, ["pagado", "despachado"])] : []),
        ...(estado === "pagado" ? [ne(pedidosWeb.estado, "despachado")] : []),
      ),
    );
}
