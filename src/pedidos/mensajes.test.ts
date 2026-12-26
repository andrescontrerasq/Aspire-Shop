import { describe, expect, it } from "vitest";
import { mensajeDeRechazo } from "./mensajes";

describe("mensajeDeRechazo", () => {
  it.each([
    ["precio_cambio", "Revisa el nuevo total"],
    ["sin_stock", "carrito"],
    ["sin_almacen_unico", "dos pedidos"],
    ["cupon_invalido", "carrito"],
    ["envio_sin_cobertura", "otra dirección"],
    ["sku_no_disponible", "carrito"],
  ] as const)("%s dice qué hacer", (error, pista) => {
    const texto = mensajeDeRechazo({ error, mensaje: "Mensaje del ERP" });
    expect(texto).toContain("Mensaje del ERP");
    expect(texto).toContain(pista);
  });

  it("un código sin pista muestra un mensaje propio, no el interno", () => {
    expect(mensajeDeRechazo({ error: "clave_reutilizada", mensaje: "clave X" })).not.toContain(
      "clave X",
    );
  });
});
