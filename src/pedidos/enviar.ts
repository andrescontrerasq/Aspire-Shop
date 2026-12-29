import type { BaseDeDatos } from "@/db/cliente";
import {
  ErrorErp,
  type ClienteCheckout,
  type ErrorDeNegocio,
  type MotivoCancelacion,
  type RespuestaPedidoCreado,
  type SolicitudPedido,
} from "@/reconciliacion/cliente-erp";
import {
  descartarClave,
  pedidoPropio,
  prepararIntento,
  registrarCierre,
  registrarCreado,
} from "./registro";

// Une el registro de la tienda con la API del ERP. El ERP decide precios, envío y stock.

/** La solicitud sin lo que pone la tienda: ids, cuenta y consentimiento. */
export type DatosPedido = Omit<SolicitudPedido, "pedido_tienda_id" | "cliente"> & {
  cliente: SinCampos<SolicitudPedido["cliente"]>;
};
type SinCampos<T> = T extends unknown ? Omit<T, "cliente_web_id" | "consentimiento"> : never;

export type ResultadoEnvio =
  | { estado: "creado"; pedido: RespuestaPedidoCreado }
  | { estado: "pedido_vigente"; numero: string; venceEn: Date }
  | { estado: "rechazado"; error: ErrorDeNegocio }
  /** No se sabe si el ERP lo creó: enviar lo mismo otra vez es seguro. */
  | { estado: "sin_respuesta" };

/** Solo con el consentimiento ya aceptado: quien llama lo valida en el formulario. */
export async function enviarPedido({
  db,
  erp,
  clienteId,
  datos,
  ahora,
}: {
  db: BaseDeDatos;
  erp: Pick<ClienteCheckout, "crearPedido">;
  /** De la sesión, nunca del formulario. */
  clienteId: string;
  datos: DatosPedido;
  ahora: Date;
}): Promise<ResultadoEnvio> {
  const intento = await prepararIntento(db, clienteId, datos, ahora);
  if (intento.estado === "pedido_vigente") return intento;

  const { pedidoTiendaId, clave } = intento;
  let resultado;
  try {
    resultado = await erp.crearPedido(
      {
        ...datos,
        pedido_tienda_id: pedidoTiendaId,
        cliente: {
          ...datos.cliente,
          cliente_web_id: clienteId,
          consentimiento: { aceptado: true, en: intento.consentimientoEn.toISOString() },
        },
      },
      clave,
    );
  } catch (error) {
    if (error instanceof ErrorErp) return { estado: "sin_respuesta" };
    throw error;
  }

  if (resultado.ok) {
    const { pedido_id, vence_en } = resultado.datos;
    const { entrega } = datos;
    await registrarCreado(
      db,
      clienteId,
      pedidoTiendaId,
      pedido_id,
      new Date(vence_en),
      ahora,
      entrega.tipo === "recojo" ? entrega.local_id : null,
    );
    return { estado: "creado", pedido: resultado.datos };
  }
  const { error } = resultado;
  if (error.error === "pedido_ya_existe") {
    await registrarCreado(db, clienteId, pedidoTiendaId, error.detalle.pedido_id, null, ahora);
  } else {
    await descartarClave(db, clienteId, pedidoTiendaId, clave);
  }
  return { estado: "rechazado", error };
}

export type ResultadoCancelacion =
  | { estado: "cancelado" | "vencido" | "no_encontrado" | "sin_respuesta" | "pago_en_proceso" }
  | { estado: "rechazado"; error: ErrorDeNegocio };

export async function cancelarPedidoWeb({
  db,
  erp,
  clienteId,
  numero,
  motivo,
}: {
  db: BaseDeDatos;
  erp: Pick<ClienteCheckout, "cancelarPedido">;
  clienteId: string;
  numero: string;
  motivo: MotivoCancelacion;
}): Promise<ResultadoCancelacion> {
  const pedido = await pedidoPropio(db, clienteId, numero);
  if (!pedido) return { estado: "no_encontrado" };
  // Cancelar ahora liberaría el stock de un pago ya aprobado.
  if (pedido.pagoEnviadoEn) return { estado: "pago_en_proceso" };
  let resultado;
  try {
    resultado = await erp.cancelarPedido(numero, motivo);
  } catch (error) {
    if (error instanceof ErrorErp) return { estado: "sin_respuesta" };
    throw error;
  }
  if (!resultado.ok) {
    if (resultado.error.error === "pedido_pagado") {
      await registrarCierre(db, clienteId, numero, "pagado");
    }
    return { estado: "rechazado", error: resultado.error };
  }
  await registrarCierre(db, clienteId, numero, resultado.datos.estado);
  return { estado: resultado.datos.estado };
}
