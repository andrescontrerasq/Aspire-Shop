import { describe, expect, it } from "vitest";
import { erroresDePedido, esquemaPedido } from "./formulario";

const SKU = "3e1c6f4b-5a7d-4c9e-8f4a-0b8d6e5f4a3b";
const valido = {
  direccion: "0192f0c1-2b3a-7c4d-8e5f-6a7b8c9d0e1f",
  nombre: "Persona de Prueba",
  tipoDocumento: "dni",
  numeroDocumento: "40123456",
  comprobante: "boleta",
  razonSocial: "",
  consentimiento: "on",
  lineas: JSON.stringify([[SKU, 2, "59.90"]]),
  envio: "10.00",
  total: "129.80",
  cupon: "",
};
const errores = (cambios: Record<string, unknown>) => {
  const r = esquemaPedido.safeParse({ ...valido, ...cambios });
  return r.success ? {} : erroresDePedido(r.error);
};

describe("esquemaPedido", () => {
  it("acepta una boleta con DNI y convierte las líneas", () => {
    expect(esquemaPedido.parse(valido)).toMatchObject({
      lineas: [{ sku_id: SKU, cantidad: 2, precio_unitario_esperado: "59.90" }],
      cupon: undefined,
    });
  });

  it("exige el consentimiento", () => {
    expect(errores({ consentimiento: undefined })).toHaveProperty("consentimiento");
  });

  it.each([
    ["dni", "1234567"],
    ["ruc", "20123456780"],
    ["ce", "12345"],
    ["pasaporte", "40123456"],
  ])("rechaza el documento %s %s", (tipoDocumento, numeroDocumento) => {
    expect(Object.keys(errores({ tipoDocumento, numeroDocumento }))).not.toHaveLength(0);
  });

  it("acepta carné de extranjería y limpia espacios", () => {
    const r = esquemaPedido.parse({
      ...valido,
      tipoDocumento: "ce",
      numeroDocumento: " 001 234 567 ",
    });
    expect(r.numeroDocumento).toBe("001234567");
  });

  it("la factura exige RUC válido y razón social", () => {
    expect(errores({ comprobante: "factura" })).toHaveProperty("comprobante");
    expect(
      errores({ comprobante: "factura", tipoDocumento: "ruc", numeroDocumento: "20100070970" }),
    ).toHaveProperty("razonSocial");
    expect(
      errores({
        comprobante: "factura",
        tipoDocumento: "ruc",
        numeroDocumento: "20100070970",
        razonSocial: "Empresa de Prueba S.A.C.",
      }),
    ).toEqual({});
  });

  it.each([
    "",
    "no es json",
    "[]",
    JSON.stringify([["x", 1, "1.00"]]),
    JSON.stringify([[SKU, 11, "1.00"]]),
    JSON.stringify([[SKU, 1, "1"]]),
  ])("rechaza las líneas %j", (lineas) => {
    expect(errores({ lineas })).toHaveProperty("lineas");
  });

  it("rechaza montos mal escritos y una dirección que no es un id", () => {
    expect(errores({ total: "129.8" })).toHaveProperty("total");
    expect(errores({ direccion: "../otra" })).toHaveProperty("direccion");
  });
});
