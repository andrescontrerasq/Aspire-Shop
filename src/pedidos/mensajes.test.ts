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

  it("RT-07: recojo agotado: no promete otra tienda ni envío, que también pueden faltar", () => {
    const error = { error: "sin_stock", mensaje: "No hay stock en ese local" } as const;
    expect(mensajeDeRechazo(error, "recojo")).toBe(
      "No hay stock en ese local. Mira abajo qué opciones te quedan.",
    );
  });

  it("RT-08: tienda desactivada: ofrece otra o envío", () => {
    const error = { error: "solicitud_invalida", mensaje: "Ese local no admite recojo." } as const;
    expect(mensajeDeRechazo(error, "recojo")).toMatch(/otra.*envío a domicilio/);
  });

  it("un código sin pista muestra un mensaje propio, no el interno", () => {
    expect(mensajeDeRechazo({ error: "clave_reutilizada", mensaje: "clave X" })).not.toContain(
      "clave X",
    );
  });
});
