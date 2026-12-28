import { describe, expect, it } from "vitest";
import { solicitudVerificacion } from "../../contratos/esquemas";
import { esquemaCodigo, esquemaDocumentoDeCompras, esquemaParametros } from "./formulario";

const documento = (tipoDocumento: string, numeroDocumento: string) =>
  esquemaDocumentoDeCompras.safeParse({ tipoDocumento, numeroDocumento });

describe("documento", () => {
  it.each([
    ["dni", " 4012-3456 ", "40123456"],
    ["ruc", "20100070970", "20100070970"],
    ["ce", "00 1234567", "001234567"],
    ["ce", "ab1234567", "AB1234567"],
  ])("%s %j queda como %s y cumple el contrato", (tipo, escrito, limpio) => {
    const r = documento(tipo, escrito);
    expect(r.data?.numeroDocumento).toBe(limpio);
    expect(
      solicitudVerificacion.safeParse({
        cliente_web_id: "019b0000-0000-7000-8000-000000000001",
        tipo_documento: tipo,
        numero_documento: limpio,
      }).success,
    ).toBe(true);
  });

  it.each([
    ["dni", "4012345"],
    ["ruc", "20100070971"],
    ["ce", "1234567"],
    ["ce", "1234567890123"],
    ["ce", "1234567ñ"],
    ["pasaporte", "40123456"],
  ])("rechaza %s %j", (tipo, numero) => {
    expect(documento(tipo, numero).success).toBe(false);
  });
});

describe("código", () => {
  it("acepta 6 dígitos, también separados o con ceros delante", () => {
    expect(esquemaCodigo.parse({ codigo: " 012 345 " })).toEqual({ codigo: "012345" });
  });
  it.each(["", "12345", "1234567", "12a456"])("rechaza %j", (codigo) => {
    expect(esquemaCodigo.safeParse({ codigo }).success).toBe(false);
  });
});

describe("parámetros de la página", () => {
  it("lee el cursor y el paso del código, e ignora lo mal formado", () => {
    expect(esquemaParametros.parse({ cursor: "abc", codigo: "1", listo: "1" })).toEqual({
      cursor: "abc",
      codigo: true,
      listo: true,
    });
    for (const malo of [{}, { cursor: "", codigo: "2" }, { cursor: ["a", "b"] }]) {
      expect(esquemaParametros.parse(malo)).toEqual({
        cursor: null,
        codigo: false,
        listo: false,
      });
    }
    expect(esquemaParametros.parse({ cursor: "x".repeat(201) }).cursor).toBeNull();
  });
});
