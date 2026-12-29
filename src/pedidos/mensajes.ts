import type { ErrorDeNegocio } from "@/reconciliacion/cliente-erp";

// Qué decirle a la clienta cuando el ERP no crea el pedido.

// Estos ya vienen del ERP diciendo qué hacer: agregarles una pista repetiría la indicación.
const COMPLETOS: ReadonlySet<ErrorDeNegocio["error"]> = new Set([
  "precio_cambio",
  "sin_almacen_unico",
]);

const PISTAS: Partial<Record<ErrorDeNegocio["error"], string>> = {
  sin_stock: "Ajusta las cantidades en tu carrito.",
  cupon_invalido: "Quita o cambia el cupón en tu carrito.",
  envio_sin_cobertura: "Elige otra dirección.",
  sku_no_disponible: "Quita el producto de tu carrito.",
};

/** Se agotó en la tienda elegida. La página vuelve a cotizar y dice qué queda: otra, envío o nada. */
const PISTAS_RECOJO: typeof PISTAS = {
  ...PISTAS,
  sin_stock: "Mira abajo qué opciones te quedan.",
};

export function mensajeDeRechazo(
  { error, mensaje }: ErrorDeNegocio,
  entrega: "despacho" | "recojo" = "despacho",
): string {
  // Así responde el ERP cuando la tienda se desactivó (recojo-tienda.md, RC-09).
  if (error === "solicitud_invalida" && entrega === "recojo") {
    return "Esa tienda no puede recibir tu pedido ahora. Elige otra o pide envío a domicilio.";
  }
  if (error === "pedido_ya_existe") return "Ya tienes un pedido reservado.";
  if (COMPLETOS.has(error)) return mensaje;
  const pista = (entrega === "recojo" ? PISTAS_RECOJO : PISTAS)[error];
  return pista
    ? `${mensaje.replace(/\.$/, "")}. ${pista}`
    : "No pudimos hacer tu pedido. Vuelve a intentarlo.";
}
