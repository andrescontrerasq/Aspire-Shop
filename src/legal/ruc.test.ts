import { describe, expect, it } from "vitest";
import { esRucValido } from "./ruc";

describe("esRucValido", () => {
  it("acepta un RUC con dígito verificador correcto", () => {
    expect(esRucValido("20100070970")).toBe(true);
  });

  it("rechaza un verificador incorrecto", () => {
    expect(esRucValido("20100070971")).toBe(false);
  });

  it("rechaza longitudes distintas de 11 y caracteres no numéricos", () => {
    expect(esRucValido("2010007097")).toBe(false);
    expect(esRucValido("201000709701")).toBe(false);
    expect(esRucValido("2010007097a")).toBe(false);
    expect(esRucValido("")).toBe(false);
  });

  it("rechaza prefijos que SUNAT no asigna", () => {
    // El verificador cuadra con el mismo cálculo, pero un RUC no puede empezar con 30.
    expect(esRucValido("30100070970")).toBe(false);
  });
});
