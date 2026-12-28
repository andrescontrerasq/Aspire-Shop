"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NumeroPedidoWeb, solicitudConfirmarPago } from "../../contratos/esquemas";
import { NOMBRE_COOKIE, NOMBRE_COOKIE_CUPON, NOMBRE_COOKIE_ENTREGA } from "@/carrito/cookie";
import { requerirSesion } from "@/cuentas/sesion";
import { baseDeDatos } from "@/db/servidor";
import { Dinero } from "@/dinero/dinero";
import type { EstadoFormulario, EstadoRespuesta } from "./estado-pago";
import { confirmarPagoWeb, pedirFormularioDePago } from "./pago";
import {
  clienteErpDePedidos,
  exigirPedidosActivos,
  puedeConfirmarPago,
  puedePedirFormulario,
} from "./servidor";
import { respuestasSimuladas, usaSimulador } from "./simulador";

// Acciones del pago. La cuenta sale de la sesión y el monto, del ERP. La respuesta de la pasarela no
// se registra en logs ni se guarda.

/** Pide el formulario solo cuando la clienta decide pagar (el ERP admite pocos por minuto). */
export async function abrirPago(numeroRecibido: string): Promise<EstadoFormulario> {
  exigirPedidosActivos();
  const cliente = await requerirSesion();
  const numero = NumeroPedidoWeb.safeParse(numeroRecibido);
  if (!numero.success) return { estado: "no_encontrado" };
  if (!puedePedirFormulario(cliente.id)) return { estado: "limite" };
  const erp = clienteErpDePedidos();
  if (!erp) return { estado: "sin_respuesta" };

  const resultado = await pedirFormularioDePago({
    db: baseDeDatos(),
    erp,
    clienteId: cliente.id,
    numero: numero.data,
    ahora: new Date(),
  });
  if (resultado.estado === "pagado" || resultado.estado === "procesando") {
    redirect(`/checkout/pedido/${numero.data}`);
  }
  if (resultado.estado !== "listo") return { estado: resultado.estado };

  const { llave_publica, monto } = resultado.formulario;
  // El formulario incrustado de Izipay necesita sus credenciales de prueba (entrega aparte).
  if (!usaSimulador(llave_publica, process.env.NODE_ENV)) return { estado: "no_disponible" };
  // Con el pago abierto los puntos ya no se cambian: la pantalla deja de ofrecerlo.
  revalidatePath("/checkout");
  return {
    estado: "simulador",
    monto: Dinero.desde(monto).formatearSoles(),
    respuestas: respuestasSimuladas(numero.data, monto),
  };
}

/** Reenvía al ERP la respuesta firmada que recibió el navegador. Repetirla no cobra dos veces. */
export async function enviarRespuestaDePago(
  numeroRecibido: string,
  respuestaRecibida: unknown,
): Promise<EstadoRespuesta> {
  exigirPedidosActivos();
  const cliente = await requerirSesion();
  const numero = NumeroPedidoWeb.safeParse(numeroRecibido);
  const respuesta = solicitudConfirmarPago.safeParse(respuestaRecibida);
  if (!numero.success) return "no_encontrado";
  if (!respuesta.success) return "invalido";
  if (!puedeConfirmarPago(cliente.id)) return "sin_respuesta";
  const erp = clienteErpDePedidos();
  if (!erp) return "sin_respuesta";

  const { estado } = await confirmarPagoWeb({
    db: baseDeDatos(),
    erp,
    clienteId: cliente.id,
    numero: numero.data,
    respuesta: respuesta.data,
    ahora: new Date(),
  });
  if (estado === "procesando" || estado === "pagado") {
    const jar = await cookies();
    for (const nombre of [NOMBRE_COOKIE, NOMBRE_COOKIE_CUPON, NOMBRE_COOKIE_ENTREGA]) {
      jar.delete(nombre);
    }
    redirect(`/checkout/pedido/${numero.data}`);
  }
  return estado;
}
