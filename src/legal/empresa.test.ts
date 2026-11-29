import { describe, expect, it } from "vitest";
import { datosDeLaEmpresa } from "./empresa";

const completos = {
  EMPRESA_RAZON_SOCIAL: "Aspire Deportes S.A.C.",
  EMPRESA_RUC: "20100070970",
  EMPRESA_DOMICILIO: "Av. Ejemplo 123, Lima",
  EMPRESA_CORREO: "contacto@ejemplo.pe",
};

describe("datosDeLaEmpresa", () => {
  it("devuelve los datos cuando están todos", () => {
    expect(datosDeLaEmpresa(completos)).toEqual({
      completos: true,
      razonSocial: "Aspire Deportes S.A.C.",
      ruc: "20100070970",
      domicilio: "Av. Ejemplo 123, Lima",
      correo: "contacto@ejemplo.pe",
    });
  });

  it("nombra lo que falta y no inventa nada", () => {
    const { EMPRESA_RUC: _a, EMPRESA_CORREO: _b, ...resto } = completos;
    expect(datosDeLaEmpresa(resto)).toEqual({ completos: false, faltantes: ["ruc", "correo"] });
  });

  it("trata un valor vacío o de solo espacios como faltante", () => {
    expect(datosDeLaEmpresa({ ...completos, EMPRESA_DOMICILIO: "   " })).toEqual({
      completos: false,
      faltantes: ["domicilio"],
    });
  });

  it("sin ninguna variable, todo falta", () => {
    expect(datosDeLaEmpresa({})).toEqual({
      completos: false,
      faltantes: ["razonSocial", "ruc", "domicilio", "correo"],
    });
  });
});
