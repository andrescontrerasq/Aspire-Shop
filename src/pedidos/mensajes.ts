import type { ErrorDeNegocio } from "@/reconciliacion/cliente-erp";

// Qué decirle a la clienta cuando el ERP no crea el pedido.

const PISTAS: Partial<Record<ErrorDeNegocio["error"], string>> = {
  precio_cambio: "Revisa el nuevo total y confirma de nuevo.",
  sin_stock: "Ajusta las cantidades en tu carrito.",
  sin_almacen_unico: "Divide la compra en dos pedidos.",
  cupon_invalido: "Quita o cambia el cupón en tu carrito.",
  envio_sin_cobertura: "Elige otra dirección.",
  sku_no_disponible: "Quita el producto de tu carrito.",
};

export function mensajeDeRechazo({ error, mensaje }: ErrorDeNegocio): string {
  if (error === "pedido_ya_existe") return "Ya tienes un pedido reservado.";
  const pista = PISTAS[error];
  return pista
    ? `${mensaje.replace(/\.$/, "")}. ${pista}`
    : "No pudimos hacer tu pedido. Vuelve a intentarlo.";
}
