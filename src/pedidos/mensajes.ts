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

export function mensajeDeRechazo({ error, mensaje }: ErrorDeNegocio): string {
  if (error === "pedido_ya_existe") return "Ya tienes un pedido reservado.";
  if (COMPLETOS.has(error)) return mensaje;
  const pista = PISTAS[error];
  return pista
    ? `${mensaje.replace(/\.$/, "")}. ${pista}`
    : "No pudimos hacer tu pedido. Vuelve a intentarlo.";
}
