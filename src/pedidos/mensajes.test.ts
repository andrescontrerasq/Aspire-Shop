import { describe, expect, it } from "vitest";
import { mensajeDeRechazo } from "./mensajes";

describe("mensajeDeRechazo", () => {
  it.each([
    ["sin_stock", "carrito"],
    ["cupon_invalido", "carrito"],
    ["envio_sin_cobertura", "otra dirección"],
    ["sku_no_disponible", "carrito"],
  ] as const)("%s dice qué hacer", (error, pista) => {
    const texto = mensajeDeRechazo({ error, mensaje: "Mensaje del ERP" });
    expect(texto).toContain("Mensaje del ERP");
    expect(texto).toContain(pista);
  });

  // Textos reales del ERP que ya dicen qué hacer: no se les agrega nada (si no, se repite).
  it.each([
    [
      "precio_cambio",
      "Cambió un precio, el envío o el descuento. Revisa el pedido y vuelve a confirmar.",
    ],
    ["sin_almacen_unico", "Estos productos se envían por separado: haz un pedido por cada uno."],
  ] as const)("%s muestra el mensaje del ERP sin repetir la indicación", (error, mensaje) => {
    expect(mensajeDeRechazo({ error, mensaje })).toBe(mensaje);
  });

  it.each([
    ["RT-07: se agotó", "sin_stock", "No hay stock suficiente"],
    ["RT-08: se desactivó", "solicitud_invalida", "Ese local no admite recojo."],
  ] as const)("recojo, %s: ofrece otra tienda o envío", (_, error, mensaje) => {
    const texto = mensajeDeRechazo({ error, mensaje }, "recojo");
    expect(texto).toMatch(/otra.*envío a domicilio/);
    expect(texto).not.toContain("carrito");
  });

  it("un código sin pista muestra un mensaje propio, no el interno", () => {
    expect(mensajeDeRechazo({ error: "clave_reutilizada", mensaje: "clave X" })).not.toContain(
      "clave X",
    );
  });
});
