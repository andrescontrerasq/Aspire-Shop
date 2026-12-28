import type { ErrorDeNegocio } from "@/reconciliacion/cliente-erp";
import type { ResultadoConfirmarCanje, ResultadoPedirCanje, ResultadoQuitarCanje } from "./canje";

export const MENSAJE_ERP_NO_RESPONDE =
  "No pudimos consultar tus puntos en este momento. Inténtalo de nuevo en unos minutos.";
export const MENSAJE_LIMITE = "Hiciste demasiados intentos. Espera un minuto e inténtalo de nuevo.";
export const MENSAJE_SOLO_DNI_O_CE =
  "Al programa solo entran compras con DNI o carné de extranjería, y tu cuenta está vinculada a otro documento.";
export const MENSAJE_INSCRIPCION_FALLIDA =
  "No pudimos inscribirte. Inténtalo de nuevo en unos minutos.";

// Canje en el pedido.

const DE_CANJE: Record<Exclude<EstadoSinExito, "rechazado">, string> = {
  no_encontrado:
    "No pudimos usar tus puntos en este pedido. Revisa que tus compras sigan vinculadas en «Mi cuenta».",
  cerrado: "Este pedido ya no espera el pago: no se pueden cambiar los puntos.",
  pago_abierto:
    "Ya abriste el pago de este pedido y su total no puede cambiar. Para cambiar tus puntos, cancela el pedido y haz otro.",
  ocupado: "Todavía estamos procesando el cambio anterior. Espera un momento y vuelve a probar.",
  limite: "Se pidieron demasiados cambios o códigos. Espera un rato antes de volver a probar.",
  falla: "No pudimos hacer el cambio en este momento. Inténtalo de nuevo.",
  no_aplicado: "No pudimos aplicar tus puntos y no los usamos. Pide otro código.",
  no_se_sabe:
    "No sabemos si tus puntos quedaron aplicados. Pide otro código para empezar de nuevo, o revisa el total al pagar.",
};

type EstadoSinExito = Exclude<
  (ResultadoPedirCanje | ResultadoConfirmarCanje | ResultadoQuitarCanje)["estado"],
  "enviado" | "aplicado" | "quitado"
>;

/** Estos ya vienen del ERP con el dato que hace falta (cuántos puntos, qué hacer). */
const DEL_ERP: ReadonlySet<ErrorDeNegocio["error"]> = new Set([
  "puntos_invalidos",
  "puntos_minimo",
  "puntos_multiplo",
  "puntos_tope",
  "puntos_saldo_insuficiente",
  "puntos_otro_documento",
  "puntos_ya_canjeado",
  "puntos_sin_codigo",
  "puntos_codigo_incorrecto",
  "puntos_codigo_vencido",
  "puntos_codigo_usado",
  "puntos_codigo_bloqueado",
]);

export function mensajeDeCanje(
  r:
    | { estado: Exclude<EstadoSinExito, "rechazado"> }
    | { estado: "rechazado"; error: ErrorDeNegocio },
): string {
  if (r.estado !== "rechazado") return DE_CANJE[r.estado];
  if (r.error.error === "puntos_sin_correo") {
    return "No tienes un correo registrado en tienda para enviarte el código. Acércate con tu documento para registrarlo.";
  }
  return DEL_ERP.has(r.error.error) ? r.error.mensaje : DE_CANJE.falla;
}
