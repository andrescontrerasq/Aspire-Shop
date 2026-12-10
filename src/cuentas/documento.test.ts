import { describe, expect, it } from "vitest";
import { esDocumentoValido, normalizarDocumento } from "./documento";

describe("documento del cliente", () => {
  it("acepta un DNI de 8 dígitos", () => {
    expect(esDocumentoValido("dni", "12345678")).toBe(true);
  });

  it("rechaza un DNI con otra longitud o letras", () => {
    expect(esDocumentoValido("dni", "1234567")).toBe(false);
    expect(esDocumentoValido("dni", "123456789")).toBe(false);
    expect(esDocumentoValido("dni", "1234567a")).toBe(false);
  });

  it("valida el RUC con su dígito verificador", () => {
    expect(esDocumentoValido("ruc", "20100070970")).toBe(true);
    expect(esDocumentoValido("ruc", "20100070971")).toBe(false);
  });

  it("quita espacios y guiones antes de validar", () => {
    expect(normalizarDocumento(" 1234 5678 ")).toBe("12345678");
    expect(normalizarDocumento("20100070970\n")).toBe("20100070970");
  });
});
