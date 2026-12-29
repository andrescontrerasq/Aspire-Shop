import type { BaseDeDatos } from "@/db/cliente";
import {
  ErrorErp,
  type ClienteCheckout,
  type ErrorDeNegocio,
  type FormularioPago,
  type SolicitudConfirmarPago,
} from "@/reconciliacion/cliente-erp";
import {
  marcarPagoAbierto,
  olvidarCanjeSiNoCuadra,
  pedidoPropio,
  registrarCierre,
  registrarPagoEnviado,
} from "./registro";

// Pago del pedido web (ERP: pago-web.md, sección 3). El ERP fija el monto, verifica la firma de la
// pasarela y decide si está pagado; la tienda pide el formulario, reenvía la respuesta firmada y
// muestra el estado. La respuesta firmada nunca se guarda ni se registra en logs.

/**
 * Lo normal es que el ERP confirme en segundos. Si pasa más, el cobro quedó en revisión: la API no lo
 * dice (docs/pendientes-erp.md) y se deduce por el tiempo.
 */
const PAGO_EN_REVISION_MS = 45_000;

type Contexto<K extends keyof ClienteCheckout> = {
  db: BaseDeDatos;
  erp: Pick<ClienteCheckout, K>;
  /** De la sesión, nunca del formulario. */
  clienteId: string;
  numero: string;
  ahora: Date;
};

type Cerrado = "pagado" | "vencido" | "cancelado";

const CIERRE: Partial<Record<ErrorDeNegocio["error"], Cerrado>> = {
  pedido_pagado: "pagado",
  pedido_vencido: "vencido",
  pedido_cancelado: "cancelado",
};

/** Una falla técnica del ERP es "no se sabe"; cualquier otro error es un defecto y sigue su curso. */
async function oSinRespuesta<T>(promesa: Promise<T>): Promise<T | null> {
  try {
    return await promesa;
  } catch (error) {
    if (error instanceof ErrorErp) return null;
    throw error;
  }
}

export type ResultadoFormulario =
  | { estado: "listo"; formulario: FormularioPago }
  | {
      estado:
        | Cerrado
        | "procesando"
        | "no_encontrado"
        | "sin_respuesta"
        /** Un cambio de puntos sin terminar: el total aún puede bajar o subir. */
        | "canje_en_curso";
    };

export async function pedirFormularioDePago({
  db,
  erp,
  clienteId,
  numero,
  ahora,
}: Contexto<"pedirFormularioPago">): Promise<ResultadoFormulario> {
  const pedido = await pedidoPropio(db, clienteId, numero);
  if (!pedido) return { estado: "no_encontrado" };
  // Otro formulario podría cobrar dos veces mientras el ERP confirma el primero.
  if (pedido.pagoEnviadoEn) return { estado: "procesando" };

  // Antes de pedirlo, y sin deshacerlo si falla: otra pestaña pudo recibir ya un formulario.
  if (!(await marcarPagoAbierto(db, clienteId, numero, ahora))) {
    return { estado: "canje_en_curso" };
  }
  const resultado = await oSinRespuesta(erp.pedirFormularioPago(numero));
  if (!resultado) return { estado: "sin_respuesta" };
  if (resultado.ok) {
    await olvidarCanjeSiNoCuadra(db, clienteId, numero, resultado.datos.monto);
    return { estado: "listo", formulario: resultado.datos };
  }
  const cierre = CIERRE[resultado.error.error];
  if (!cierre) return { estado: "sin_respuesta" };
  await registrarCierre(db, clienteId, numero, cierre);
  return { estado: cierre };
}

export type ResultadoPago = {
  estado:
    | "procesando"
    | "pagado"
    | "rechazado"
    /** La firma no es de la pasarela: el ERP no guardó nada. */
    | "invalido"
    | "no_encontrado"
    /** No se sabe si el ERP la recibió: reenviar la misma respuesta es seguro. */
    | "sin_respuesta";
};

export async function confirmarPagoWeb({
  db,
  erp,
  clienteId,
  numero,
  respuesta,
  ahora,
}: Contexto<"confirmarPago"> & { respuesta: SolicitudConfirmarPago }): Promise<ResultadoPago> {
  if (!(await pedidoPropio(db, clienteId, numero))) return { estado: "no_encontrado" };
  const resultado = await oSinRespuesta(erp.confirmarPago(numero, respuesta));
  if (!resultado) return { estado: "sin_respuesta" };
  if (!resultado.ok) {
    return { estado: resultado.error.error === "firma_invalida" ? "invalido" : "sin_respuesta" };
  }
  const { estado } = resultado.datos;
  if (estado === "procesando") await registrarPagoEnviado(db, clienteId, numero, ahora);
  if (estado === "pagado") await registrarCierre(db, clienteId, numero, "pagado");
  return { estado };
}

export type EstadoDelPedido =
  /** `recojo`: la tienda donde se recoge. En un recojo, `despachado` es que ya se entregó. */
  | { estado: "pagado" | "despachado"; comprobante?: string; recojo?: string }
  /** `pudoPagar`: se abrió el pago, así que pudo haber un cobro del que la tienda no se enteró. */
  | { estado: "vencido"; pudoPagar: boolean }
  | { estado: "cancelado"; conPago: boolean; pudoPagar: boolean; recojo?: string }
  | {
      estado:
        | "esperando_pago"
        | "procesando"
        /** El ERP recibió el pago y no lo confirma: lo mira una persona. */
        | "en_revision"
        | "no_encontrado"
        | "sin_respuesta";
    };

export async function consultarPedidoWeb({
  db,
  erp,
  clienteId,
  numero,
  ahora,
}: Contexto<"consultarPedido">): Promise<EstadoDelPedido> {
  const pedido = await pedidoPropio(db, clienteId, numero);
  if (!pedido) return { estado: "no_encontrado" };
  const actual = await oSinRespuesta(erp.consultarPedido(numero));
  if (!actual) return { estado: "sin_respuesta" };

  const { estado } = actual;
  const { pagoEnviadoEn } = pedido;
  const conPago = pagoEnviadoEn !== null;
  const pudoPagar = conPago || pedido.pagoAbiertoEn !== null;
  // Un pago que llegó tarde: el ERP aún puede reservar de nuevo o devolverlo (pago-web.md, regla 6).
  if (pagoEnviadoEn && (estado === "esperando_pago" || estado === "vencido")) {
    const espera = ahora.getTime() - pagoEnviadoEn.getTime();
    return { estado: espera > PAGO_EN_REVISION_MS ? "en_revision" : "procesando" };
  }
  if (estado === "esperando_pago") return { estado };
  await registrarCierre(db, clienteId, numero, estado);
  if (estado === "vencido") return { estado, pudoPagar };
  const recojo = pedido.localRecojoId ? { recojo: pedido.localRecojoId } : {};
  if (estado === "cancelado") return { estado, conPago, pudoPagar, ...recojo };
  return {
    estado,
    ...(actual.comprobante ? { comprobante: actual.comprobante } : {}),
    ...recojo,
  };
}
