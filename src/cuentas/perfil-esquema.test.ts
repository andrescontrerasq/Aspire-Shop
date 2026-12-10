import { describe, expect, it } from "vitest";
import {
  esquemaConsentimientoContacto,
  esquemaDocumentoCliente,
  esquemaNombre,
} from "./perfil-esquema";

describe("esquemaDocumentoCliente", () => {
  it("acepta un DNI y un RUC válidos y normaliza espacios y guiones", () => {
    expect(
      esquemaDocumentoCliente.parse({ tipoDocumento: "dni", numeroDocumento: " 1234 5678 " }),
    ).toEqual({
      tipoDocumento: "dni",
      numeroDocumento: "12345678",
    });
    expect(
      esquemaDocumentoCliente.parse({ tipoDocumento: "ruc", numeroDocumento: "20100070970" })
        .numeroDocumento,
    ).toBe("20100070970");
  });

  it("rechaza un número que no corresponde al tipo", () => {
    expect(
      esquemaDocumentoCliente.safeParse({ tipoDocumento: "dni", numeroDocumento: "20100070970" })
        .success,
    ).toBe(false);
    expect(
      esquemaDocumentoCliente.safeParse({ tipoDocumento: "ruc", numeroDocumento: "20100070971" })
        .success,
    ).toBe(false);
  });

  it("solo admite DNI y RUC", () => {
    expect(
      esquemaDocumentoCliente.safeParse({ tipoDocumento: "pasaporte", numeroDocumento: "A1234567" })
        .success,
    ).toBe(false);
  });
});

describe("esquemaNombre", () => {
  it("recorta y exige entre 2 y 120 caracteres", () => {
    expect(esquemaNombre.parse({ nombre: "  Ana Pérez " }).nombre).toBe("Ana Pérez");
    expect(esquemaNombre.safeParse({ nombre: "A" }).success).toBe(false);
    expect(esquemaNombre.safeParse({ nombre: "x".repeat(121) }).success).toBe(false);
  });
});

describe("esquemaConsentimientoContacto", () => {
  it("la casilla marcada es true y la ausente es false", () => {
    expect(esquemaConsentimientoContacto.parse({ aceptaContacto: "on" }).aceptaContacto).toBe(true);
    expect(esquemaConsentimientoContacto.parse({}).aceptaContacto).toBe(false);
  });
});
