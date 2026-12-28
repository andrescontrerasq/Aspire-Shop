import { expect, it } from "vitest";
import { mensajeDeCanje } from "./mensajes";

const rechazo = (error: "puntos_tope" | "puntos_sin_correo" | "sin_stock") =>
  mensajeDeCanje({ estado: "rechazado", error: { error, mensaje: "Hasta 495 puntos." } });

it("el tope lo explica el ERP; un error ajeno no muestra su texto", () => {
  expect(rechazo("puntos_tope")).toBe("Hasta 495 puntos.");
  expect(rechazo("puntos_sin_correo")).toContain("correo registrado en tienda");
  expect(rechazo("sin_stock")).toBe(mensajeDeCanje({ estado: "falla" }));
});
