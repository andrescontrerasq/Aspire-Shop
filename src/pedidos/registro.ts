import { createHash, randomUUID } from "node:crypto";
import {
  and,
  desc,
  eq,
  gt,
  inArray,
  isNotNull,
  isNull,
  lte,
  ne,
  notInArray,
  or,
  sql,
} from "drizzle-orm";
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

/** Después de un día ya no se avisa: quien pagó tuvo tiempo de verlo y quien no, sigue comprando. */
const AVISO_PAGO_MS = 24 * 60 * 60_000;

const SIN_CANJE = { canjePuntos: null, canjeMonto: null, canjeTotal: null };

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
      .set({ estado: "vencido", ...SIN_CANJE, actualizadoEn: ahora })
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

/**
 * El ERP tiene el pedido. Repetirlo no cambia nada. `localRecojoId` solo cuando el ERP confirmó esta
 * misma solicitud: si dijo que ya existía uno, pudo crearse con otra entrega.
 */
export async function registrarCreado(
  db: BaseDeDatos,
  clienteId: string,
  pedidoTiendaId: string,
  numero: string,
  venceEn: Date | null,
  ahora: Date,
  localRecojoId: string | null = null,
): Promise<void> {
  await db
    .update(pedidosWeb)
    .set({
      estado: "esperando_pago",
      numero,
      venceEn: venceEn ?? new Date(ahora.getTime() + RESERVA_MS),
      huellaSolicitud: null,
      localRecojoId,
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

/** Los puntos reservados en el pedido, con los montos que dio el ERP. */
export type Canje = { puntos: number; monto: string; total: string };

export type PedidoVigente = {
  numero: string;
  venceEn: Date;
  pagoEnProceso?: true;
  /** Ya se abrió un pago: los puntos no se pueden cambiar. */
  pagoAbierto?: true;
  canje?: Canje;
};

function canjeDe(fila: {
  canjePuntos: number | null;
  canjeMonto: string | null;
  canjeTotal: string | null;
}): Canje | null {
  const { canjePuntos: puntos, canjeMonto: monto, canjeTotal: total } = fila;
  return puntos !== null && monto !== null && total !== null ? { puntos, monto, total } : null;
}

/**
 * El pedido reservado que espera el pago o, si no hay, el que tiene un pago en proceso. En ese orden:
 * el pago tardío de un pedido anterior no esconde el que la clienta ya reservó.
 */
export async function pedidoVigente(
  db: BaseDeDatos,
  clienteId: string,
  ahora: Date,
): Promise<PedidoVigente | null> {
  const [fila] = await db
    .select()
    .from(pedidosWeb)
    .where(
      and(
        eq(pedidosWeb.clienteId, clienteId),
        eq(pedidosWeb.estado, "esperando_pago"),
        gt(pedidosWeb.venceEn, ahora),
        isNull(pedidosWeb.pagoEnviadoEn),
      ),
    );
  if (!fila) {
    const [enProceso] = await db
      .select({ numero: pedidosWeb.numero, venceEn: pedidosWeb.venceEn })
      .from(pedidosWeb)
      .where(pagoEnProceso(clienteId, ahora));
    return enProceso
      ? { numero: enProceso.numero!, venceEn: enProceso.venceEn!, pagoEnProceso: true }
      : null;
  }
  const canje = canjeDe(fila);
  return {
    numero: fila.numero!,
    venceEn: fila.venceEn!,
    ...(fila.pagoAbiertoEn ? { pagoAbierto: true as const } : {}),
    ...(canje ? { canje } : {}),
  };
}

export type PagoPorAclarar = {
  numero: string;
  /** La tienda le pasó al ERP un pago aprobado; si no, solo se sabe que el pago se abrió. */
  enviado: boolean;
};

/**
 * El último pedido que venció con el pago abierto y sin confirmar. La pasarela avisa del cobro al ERP
 * y no a la tienda: aquí no se puede afirmar que no se pagó.
 */
export async function pagoPorAclarar(
  db: BaseDeDatos,
  clienteId: string,
  ahora: Date,
): Promise<PagoPorAclarar | null> {
  const [fila] = await db
    .select({ numero: pedidosWeb.numero, pagoEnviadoEn: pedidosWeb.pagoEnviadoEn })
    .from(pedidosWeb)
    .where(
      and(
        eq(pedidosWeb.clienteId, clienteId),
        inArray(pedidosWeb.estado, ["esperando_pago", "vencido"]),
        isNotNull(pedidosWeb.pagoAbiertoEn),
        lte(pedidosWeb.venceEn, ahora),
        gt(pedidosWeb.venceEn, new Date(ahora.getTime() - AVISO_PAGO_MS)),
      ),
    )
    .orderBy(desc(pedidosWeb.creadoEn))
    .limit(1);
  return fila ? { numero: fila.numero!, enviado: fila.pagoEnviadoEn !== null } : null;
}

export async function pedidoPropio(
  db: BaseDeDatos,
  clienteId: string,
  numero: string,
): Promise<{
  estado: string;
  pagoEnviadoEn: Date | null;
  pagoAbiertoEn: Date | null;
  localRecojoId: string | null;
} | null> {
  const [fila] = await db
    .select({
      estado: pedidosWeb.estado,
      pagoEnviadoEn: pedidosWeb.pagoEnviadoEn,
      pagoAbiertoEn: pedidosWeb.pagoAbiertoEn,
      localRecojoId: pedidosWeb.localRecojoId,
    })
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
 * Hay un cobro en revisión y la reserva venció: no debe impedir un pedido nuevo, pero la clienta
 * tiene que seguir viendo que ese pago se recibió. La marca se lleva a cuando ya no bloquea.
 */
export async function dejarDeEsperarElPago(
  db: BaseDeDatos,
  clienteId: string,
  numero: string,
  ahora: Date,
): Promise<void> {
  const yaNoBloquea = new Date(ahora.getTime() - PAGO_EN_PROCESO_MS);
  await db
    .update(pedidosWeb)
    .set({ pagoEnviadoEn: yaNoBloquea })
    .where(
      and(
        eq(pedidosWeb.clienteId, clienteId),
        eq(pedidosWeb.numero, numero),
        or(isNull(pedidosWeb.pagoEnviadoEn), gt(pedidosWeb.pagoEnviadoEn, yaNoBloquea)),
      ),
    );
}

/**
 * Ese dinero ya no está pendiente (devuelto o atendido): deja de contar como pago en proceso. Si el
 * pedido además está cerrado, tampoco queda nada que aclarar.
 */
export async function olvidarPagoEnviado(
  db: BaseDeDatos,
  clienteId: string,
  numero: string,
  cerrado: boolean,
): Promise<void> {
  await db
    .update(pedidosWeb)
    .set({ pagoEnviadoEn: null, ...(cerrado ? { pagoAbiertoEn: null } : {}) })
    .where(and(eq(pedidosWeb.clienteId, clienteId), eq(pedidosWeb.numero, numero)));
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
    .set({ estado, ...SIN_CANJE, actualizadoEn: new Date() })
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

/**
 * Más que lo que puede tardar un cambio de puntos con sus reintentos. Si el proceso muere a la
 * mitad, el turno vence solo.
 */
const TURNO_CANJE_MS = 60_000;

const suyo = (clienteId: string, numero: string) =>
  and(eq(pedidosWeb.clienteId, clienteId), eq(pedidosWeb.numero, numero));

const turnoLibre = (ahora: Date) =>
  or(isNull(pedidosWeb.canjeTurnoHasta), lte(pedidosWeb.canjeTurnoHasta, ahora));

export type Turno =
  | { estado: "tomado"; hasta: Date; canje: Canje | null }
  | { estado: "no_encontrado" | "cerrado" | "pago_abierto" | "ocupado" };

/**
 * Un solo cambio de puntos a la vez por pedido, y ninguno desde que se abre un pago: si el total
 * bajara con el formulario abierto, la clienta podría pagar el monto anterior.
 */
export async function tomarTurnoDeCanje(
  db: BaseDeDatos,
  clienteId: string,
  numero: string,
  ahora: Date,
): Promise<Turno> {
  const hasta = new Date(ahora.getTime() + TURNO_CANJE_MS);
  const [tomado] = await db
    .update(pedidosWeb)
    .set({ canjeTurnoHasta: hasta })
    .where(
      and(
        suyo(clienteId, numero),
        eq(pedidosWeb.estado, "esperando_pago"),
        isNull(pedidosWeb.pagoAbiertoEn),
        turnoLibre(ahora),
      ),
    )
    .returning();
  if (tomado) return { estado: "tomado", hasta, canje: canjeDe(tomado) };
  const [fila] = await db
    .select({ estado: pedidosWeb.estado, pagoAbiertoEn: pedidosWeb.pagoAbiertoEn })
    .from(pedidosWeb)
    .where(suyo(clienteId, numero));
  if (!fila) return { estado: "no_encontrado" };
  if (fila.estado !== "esperando_pago") return { estado: "cerrado" };
  return { estado: fila.pagoAbiertoEn ? "pago_abierto" : "ocupado" };
}

/** Suelta solo el turno propio: uno vencido pudo pasar a otro cambio. */
export async function soltarTurnoDeCanje(
  db: BaseDeDatos,
  clienteId: string,
  numero: string,
  hasta: Date,
): Promise<void> {
  await db
    .update(pedidosWeb)
    .set({ canjeTurnoHasta: null })
    .where(and(suyo(clienteId, numero), eq(pedidosWeb.canjeTurnoHasta, hasta)));
}

/** `false` si hay un cambio de puntos en curso: aún no se sabe cuánto hay que pagar. */
export async function marcarPagoAbierto(
  db: BaseDeDatos,
  clienteId: string,
  numero: string,
  ahora: Date,
): Promise<boolean> {
  const filas = await db
    .update(pedidosWeb)
    .set({ pagoAbiertoEn: sql`coalesce(${pedidosWeb.pagoAbiertoEn}, ${ahora.toISOString()})` })
    .where(and(suyo(clienteId, numero), turnoLibre(ahora)))
    .returning({ numero: pedidosWeb.numero });
  return filas.length > 0;
}

export async function registrarCanje(
  db: BaseDeDatos,
  clienteId: string,
  numero: string,
  canje: Canje | null,
): Promise<void> {
  await db
    .update(pedidosWeb)
    .set(
      canje
        ? { canjePuntos: canje.puntos, canjeMonto: canje.monto, canjeTotal: canje.total }
        : SIN_CANJE,
    )
    .where(suyo(clienteId, numero));
}

/** El pago lo cobra el ERP: si el total no es el que se guardó con el canje, esa copia no sirve. */
export async function olvidarCanjeSiNoCuadra(
  db: BaseDeDatos,
  clienteId: string,
  numero: string,
  totalDelErp: string,
): Promise<void> {
  await db
    .update(pedidosWeb)
    .set(SIN_CANJE)
    .where(and(suyo(clienteId, numero), ne(pedidosWeb.canjeTotal, totalDelErp)));
}
