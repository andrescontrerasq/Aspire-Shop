import type { BaseDeDatos } from "@/db/cliente";
import {
  pedidoVigente,
  registrarCanje,
  soltarTurnoDeCanje,
  tomarTurnoDeCanje,
  type Canje,
  type Turno,
} from "@/pedidos/registro";
import {
  ErrorErp,
  type ClientePuntos,
  type CodigoDeCanje,
  type ErrorDeNegocio,
} from "@/reconciliacion/cliente-erp";

// Canje de puntos en un pedido reservado, antes de pagarlo (puntos.md del ERP, sección 10, PP-10). El
// ERP valida el saldo y el tope, reserva los puntos y da el total. Cada cambio corre con un turno que
// impide abrir el pago mientras tanto. Nunca se registran la cuenta, los puntos ni el código.

type ClienteCanje = Pick<
  ClientePuntos,
  "pedirCodigoDeCanje" | "confirmarCodigoDeCanje" | "quitarCanje"
>;
type Contexto<K extends keyof ClienteCanje = keyof ClienteCanje> = {
  db: BaseDeDatos;
  erp: Pick<ClienteCanje, K>;
  /** De la sesión, nunca del formulario. */
  clienteId: string;
  numero: string;
  ahora: Date;
};

type SinTurno = Exclude<Turno["estado"], "tomado">;
type Falla =
  { estado: SinTurno | "limite" | "falla" } | { estado: "rechazado"; error: ErrorDeNegocio };

export type ResultadoPedirCanje = { estado: "enviado"; codigo: CodigoDeCanje } | Falla;
export type ResultadoConfirmarCanje =
  | { estado: "aplicado"; canje: Canje }
  /** Se perdió la respuesta y se soltaron los puntos: hay que empezar otra vez. */
  | { estado: "no_aplicado" }
  /** Se perdió la respuesta y tampoco se pudieron soltar. */
  | { estado: "no_se_sabe" }
  | Falla;
export type ResultadoQuitarCanje = { estado: "quitado" } | Falla;

async function conTurno<T>(
  { db, clienteId, numero, ahora }: Contexto<never>,
  hacer: (canje: Canje | null) => Promise<T>,
): Promise<T | { estado: SinTurno }> {
  const turno = await tomarTurnoDeCanje(db, clienteId, numero, ahora);
  if (turno.estado !== "tomado") return { estado: turno.estado };
  try {
    return await hacer(turno.canje);
  } finally {
    await soltarTurnoDeCanje(db, clienteId, numero, turno.hasta);
  }
}

function fallaDelErp(error: unknown, accion: string): Falla {
  if (!(error instanceof ErrorErp)) throw error;
  // Sin vínculo (la ficha pasó a otra cuenta) o un pedido que no es de ella.
  if (error.estado === 404) return { estado: "no_encontrado" };
  console.error(`[puntos] ${accion}: estado ${error.estado ?? "sin respuesta"}`);
  return { estado: error.estado === 429 ? "limite" : "falla" };
}

const rechazo = (error: ErrorDeNegocio): Falla =>
  error.error === "pedido_no_editable" ? { estado: "cerrado" } : { estado: "rechazado", error };

async function quitar({
  db,
  erp,
  clienteId,
  numero,
}: Contexto<"quitarCanje">): Promise<ResultadoQuitarCanje> {
  try {
    const r = await erp.quitarCanje(numero, clienteId);
    if (!r.ok) return rechazo(r.error);
  } catch (error) {
    return fallaDelErp(error, "quitar canje");
  }
  await registrarCanje(db, clienteId, numero, null);
  return { estado: "quitado" };
}

/** Manda el código al correo de la ficha. Uno nuevo anula el anterior. */
export function pedirCanje(ctx: Contexto & { puntos: number }): Promise<ResultadoPedirCanje> {
  const { erp, clienteId, numero, puntos } = ctx;
  return conTurno(ctx, async (canje): Promise<ResultadoPedirCanje> => {
    try {
      let r = await erp.pedirCodigoDeCanje(numero, clienteId, puntos);
      if (!r.ok && r.error.error === "puntos_ya_canjeado" && !canje) {
        // Quedó reservado de una confirmación cuya respuesta se perdió: la clienta está eligiendo
        // de nuevo, así que se suelta y se pide otra vez.
        const soltado = await quitar(ctx);
        if (soltado.estado !== "quitado") return soltado;
        r = await erp.pedirCodigoDeCanje(numero, clienteId, puntos);
      }
      return r.ok ? { estado: "enviado", codigo: r.datos } : rechazo(r.error);
    } catch (error) {
      return fallaDelErp(error, "pedir código");
    }
  });
}

/** Con el código correcto, el ERP reserva los puntos y da el total a pagar. */
export function confirmarCanje(
  ctx: Contexto & { codigo: string },
): Promise<ResultadoConfirmarCanje> {
  const { db, erp, clienteId, numero, codigo } = ctx;
  return conTurno(ctx, async (aplicado): Promise<ResultadoConfirmarCanje> => {
    // Doble envío u otra pestaña: repetir el código no debe soltar los puntos ya aplicados.
    if (aplicado) return { estado: "aplicado", canje: aplicado };
    let resultado: Falla;
    try {
      const r = await erp.confirmarCodigoDeCanje(numero, clienteId, codigo);
      if (r.ok) {
        const { puntos, monto, total_a_pagar: total } = r.datos;
        const canje = { puntos, monto, total };
        await registrarCanje(db, clienteId, numero, canje);
        return { estado: "aplicado", canje };
      }
      resultado = rechazo(r.error);
    } catch (error) {
      resultado = fallaDelErp(error, "confirmar código");
    }
    const perdido =
      resultado.estado === "falla" ||
      (resultado.estado === "rechazado" && resultado.error.error === "puntos_codigo_usado");
    if (!perdido) return resultado;
    // Pudo quedar reservado sin que la tienda sepa el total: se vuelve a un estado conocido.
    const soltado = await quitar(ctx);
    return { estado: soltado.estado === "quitado" ? "no_aplicado" : "no_se_sabe" };
  });
}

export function quitarCanje(ctx: Contexto<"quitarCanje">): Promise<ResultadoQuitarCanje> {
  return conTurno(ctx, () => quitar(ctx));
}

/**
 * Antes de quitar el vínculo de «Mis compras»: sin él, el ERP ya no deja soltar los puntos del
 * pedido. `false` si siguen reservados.
 */
export async function soltarCanjeVigente({
  db,
  erp,
  clienteId,
  ahora,
}: Omit<Contexto<"quitarCanje">, "numero">): Promise<boolean> {
  const vigente = await pedidoVigente(db, clienteId, ahora);
  if (!vigente?.canje) return true;
  const r = await quitarCanje({ db, erp, clienteId, numero: vigente.numero, ahora });
  // Vencido o pagado: el ERP ya resolvió esos puntos.
  return r.estado === "quitado" || r.estado === "cerrado";
}
