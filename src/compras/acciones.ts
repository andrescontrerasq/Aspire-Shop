"use server";

import { redirect } from "next/navigation";
import { ESTADO_CUENTA_INICIAL, type EstadoCuenta } from "@/cuentas/estado";
import { requerirSesion } from "@/cuentas/sesion";
import { baseDeDatos } from "@/db/servidor";
import { soltarCanjeVigente } from "@/puntos/canje";
import { clienteErpDePuntos } from "@/puntos/servidor";
import { cabecerasConIp, dentroDelLimite, textoDe } from "@/cuentas/solicitud";
import { ESTADO_PEDIR_INICIAL, type EstadoPedirCodigo } from "./estado";
import { esquemaCodigo, esquemaDocumentoDeCompras } from "./formulario";
import {
  mensajeDeCodigo,
  MENSAJE_ERP_NO_RESPONDE,
  MENSAJE_LIMITE,
  MENSAJE_LIMITE_CODIGOS,
  MENSAJE_NO_ENVIADO,
} from "./mensajes";
import {
  clienteErpDeCompras,
  puedeConfirmarCodigo,
  puedeDesvincular,
  puedePedirCodigo,
} from "./servidor";
import { confirmarCodigo, pedirCodigo, quitarVinculo } from "./vinculo";

// Acciones de «Mis compras» (mis-compras.md del ERP). La cuenta sale siempre de la SESIÓN. No se
// guarda ni se registra lo que escribió la clienta: ni el documento ni el código (Ley 29733).

// Por IP, además del límite por cuenta: frena a quien prueba documentos con varias cuentas.
const LIMITE_CODIGOS_POR_IP = { max: 10, ventanaSegundos: 60 * 60 };

export async function pedirCodigoDeCompras(
  _anterior: EstadoPedirCodigo,
  formData: FormData,
): Promise<EstadoPedirCodigo> {
  const cliente = await requerirSesion();
  const valores = {
    tipoDocumento: textoDe(formData, "tipoDocumento"),
    numeroDocumento: textoDe(formData, "numeroDocumento"),
  };
  const con = (cambios: Partial<EstadoPedirCodigo>): EstadoPedirCodigo => ({
    ...ESTADO_PEDIR_INICIAL,
    valores,
    ...cambios,
  });

  const entrada = esquemaDocumentoDeCompras.safeParse(valores);
  if (!entrada.success) {
    const esTipo = entrada.error.issues[0]?.path[0] === "tipoDocumento";
    return con({
      errores: esTipo
        ? { tipoDocumento: "Elige el tipo de documento." }
        : { numeroDocumento: "El número de documento no es válido para el tipo elegido." },
    });
  }
  const erp = clienteErpDeCompras();
  if (!erp) return con({ general: MENSAJE_ERP_NO_RESPONDE });
  const { ip } = await cabecerasConIp();
  if (
    !puedePedirCodigo(cliente.id) ||
    !(await dentroDelLimite("compras-codigo", ip, LIMITE_CODIGOS_POR_IP))
  ) {
    return con({ general: MENSAJE_LIMITE_CODIGOS });
  }

  const r = await pedirCodigo(erp, cliente.id, entrada.data);
  switch (r.tipo) {
    case "enviado":
      return con({ enviadoA: r.correo });
    case "no_enviado":
      return con({ general: MENSAJE_NO_ENVIADO });
    case "limite":
      return con({ general: MENSAJE_LIMITE_CODIGOS });
    case "falla":
      return con({ general: MENSAJE_ERP_NO_RESPONDE });
  }
}

export async function confirmarCodigoDeCompras(
  _anterior: EstadoCuenta,
  formData: FormData,
): Promise<EstadoCuenta> {
  const cliente = await requerirSesion();
  const entrada = esquemaCodigo.safeParse({ codigo: textoDe(formData, "codigo") });
  if (!entrada.success) {
    return {
      ...ESTADO_CUENTA_INICIAL,
      errores: { codigo: "Escribe los 6 dígitos del código." },
    };
  }
  const erp = clienteErpDeCompras();
  if (!erp) return { ...ESTADO_CUENTA_INICIAL, general: MENSAJE_ERP_NO_RESPONDE };
  if (!puedeConfirmarCodigo(cliente.id)) {
    return { ...ESTADO_CUENTA_INICIAL, general: MENSAJE_LIMITE };
  }
  const r = await confirmarCodigo(erp, cliente.id, entrada.data.codigo);
  if (r !== "vinculado") return { ...ESTADO_CUENTA_INICIAL, general: mensajeDeCodigo(r) };
  // Con otra dirección la página empieza desde arriba, no a la altura del botón.
  redirect("/cuenta/compras?listo=1");
}

export async function desvincularCompras(): Promise<EstadoCuenta> {
  const cliente = await requerirSesion();
  const erp = clienteErpDeCompras();
  if (!erp) return { ...ESTADO_CUENTA_INICIAL, general: MENSAJE_ERP_NO_RESPONDE };
  if (!puedeDesvincular(cliente.id)) return { ...ESTADO_CUENTA_INICIAL, general: MENSAJE_LIMITE };
  // Sin vínculo el ERP ya no deja soltar los puntos de un pedido sin pagar.
  const puntos = clienteErpDePuntos();
  if (
    puntos &&
    !(await soltarCanjeVigente({
      db: baseDeDatos(),
      erp: puntos,
      clienteId: cliente.id,
      ahora: new Date(),
    }))
  ) {
    return {
      ...ESTADO_CUENTA_INICIAL,
      general: "Tienes un pedido sin pagar que usa tus puntos. Págalo o cancélalo primero.",
    };
  }
  if (!(await quitarVinculo(erp, cliente.id))) {
    return {
      ...ESTADO_CUENTA_INICIAL,
      general: "No pudimos quitar el vínculo. Inténtalo de nuevo en unos minutos.",
    };
  }
  redirect("/cuenta/compras");
}
