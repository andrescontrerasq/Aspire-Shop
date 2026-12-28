"use server";

import { revalidatePath } from "next/cache";
import { NumeroPedidoWeb } from "../../contratos/esquemas";
import { esquemaCodigo } from "@/compras/formulario";
import { ESTADO_CUENTA_INICIAL, type EstadoCuenta } from "@/cuentas/estado";
import { requerirSesion } from "@/cuentas/sesion";
import { cabecerasConIp, dentroDelLimite, textoDe } from "@/cuentas/solicitud";
import { baseDeDatos } from "@/db/servidor";
import { Dinero } from "@/dinero/dinero";
import { exigirPedidosActivos } from "@/pedidos/servidor";
import { confirmarCanje, pedirCanje, quitarCanje } from "./canje";
import { ESTADO_PEDIR_CANJE_INICIAL, type EstadoPedirCanje } from "./estado";
import { esquemaPuntosACanjear } from "./formulario";
import { mensajeDeCanje, MENSAJE_ERP_NO_RESPONDE, MENSAJE_LIMITE } from "./mensajes";
import { clienteErpDePuntos, puedeCambiarCanje, puedeConfirmarCanje } from "./servidor";

// Usar puntos en el pedido reservado (puntos.md del ERP, sección 10). La cuenta sale de la SESIÓN y
// los montos, del ERP. No se registra lo que escribió la clienta.

// Por IP, además del límite por cuenta y del que pone el ERP (5 códigos por cuenta y hora).
const LIMITE_CODIGOS_POR_IP = { max: 15, ventanaSegundos: 60 * 60 };

const errorGeneral = (general: string): EstadoCuenta => ({ ...ESTADO_CUENTA_INICIAL, general });

/** La cuenta, el pedido y el ERP; o el mensaje de por qué no se puede. */
async function preparar(formData: FormData, puede: (clienteId: string) => boolean) {
  exigirPedidosActivos();
  const cliente = await requerirSesion();
  const numero = NumeroPedidoWeb.safeParse(textoDe(formData, "numero"));
  if (!numero.success) return mensajeDeCanje({ estado: "no_encontrado" });
  const erp = clienteErpDePuntos();
  if (!erp) return MENSAJE_ERP_NO_RESPONDE;
  if (!puede(cliente.id)) return MENSAJE_LIMITE;
  return {
    db: baseDeDatos(),
    erp,
    clienteId: cliente.id,
    numero: numero.data,
    ahora: new Date(),
  };
}

export async function pedirCodigoDeCanje(
  _anterior: EstadoPedirCanje,
  formData: FormData,
): Promise<EstadoPedirCanje> {
  const valores = { puntos: textoDe(formData, "puntos") };
  const con = (cambios: Partial<EstadoPedirCanje>): EstadoPedirCanje => ({
    ...ESTADO_PEDIR_CANJE_INICIAL,
    valores,
    ...cambios,
  });
  const entrada = esquemaPuntosACanjear.safeParse(valores);
  if (!entrada.success) return con({ errores: { puntos: "Escribe cuántos puntos quieres usar." } });
  const ctx = await preparar(formData, puedeCambiarCanje);
  if (typeof ctx === "string") return con({ general: ctx });
  const { ip } = await cabecerasConIp();
  if (!(await dentroDelLimite("puntos-codigo", ip, LIMITE_CODIGOS_POR_IP))) {
    return con({ general: mensajeDeCanje({ estado: "limite" }) });
  }

  const r = await pedirCanje({ ...ctx, puntos: entrada.data.puntos });
  if (r.estado !== "enviado") return con({ general: mensajeDeCanje(r) });
  const { correo, puntos, monto } = r.codigo;
  return con({ enviado: { correo, puntos, descuento: Dinero.desde(monto).formatearSoles() } });
}

export async function confirmarCodigoDeCanje(
  _anterior: EstadoCuenta,
  formData: FormData,
): Promise<EstadoCuenta> {
  const entrada = esquemaCodigo.safeParse({ codigo: textoDe(formData, "codigo") });
  if (!entrada.success) {
    return { ...ESTADO_CUENTA_INICIAL, errores: { codigo: "Escribe los 6 dígitos del código." } };
  }
  const ctx = await preparar(formData, puedeConfirmarCanje);
  if (typeof ctx === "string") return errorGeneral(ctx);
  const r = await confirmarCanje({ ...ctx, codigo: entrada.data.codigo });
  if (r.estado !== "aplicado") return errorGeneral(mensajeDeCanje(r));
  revalidatePath("/checkout");
  return ESTADO_CUENTA_INICIAL;
}

export async function quitarPuntosDelPedido(
  _anterior: EstadoCuenta,
  formData: FormData,
): Promise<EstadoCuenta> {
  const ctx = await preparar(formData, puedeCambiarCanje);
  if (typeof ctx === "string") return errorGeneral(ctx);
  const r = await quitarCanje(ctx);
  if (r.estado !== "quitado") return errorGeneral(mensajeDeCanje(r));
  revalidatePath("/checkout");
  return ESTADO_CUENTA_INICIAL;
}
