import { expect, it } from "vitest";
import { MENSAJE_ERP_NO_RESPONDE, MENSAJE_LIMITE, mensajeDeCodigo } from "./mensajes";

it.each(["agotado", "vencido", "usado"] as const)("un código %s pide otro", (resultado) => {
  expect(mensajeDeCodigo(resultado)).toContain("Pide otro.");
});

it("distingue un código mal escrito, el límite y la falla del ERP", () => {
  expect(mensajeDeCodigo("incorrecto")).toContain("vuelve a escribirlo");
  expect(mensajeDeCodigo("limite")).toBe(MENSAJE_LIMITE);
  expect(mensajeDeCodigo("falla")).toBe(MENSAJE_ERP_NO_RESPONDE);
});
