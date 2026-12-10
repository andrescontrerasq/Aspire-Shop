import { describe, expect, it } from "vitest";
import { VERSION_POLITICA_PRIVACIDAD } from "./consentimiento";
import { esquemaIngreso, esquemaRegistro } from "./registro";

const valido = {
  nombre: "Ana Pérez",
  correo: "  Ana.Perez@Example.COM ",
  contrasena: "camino al estadio nacional",
  aceptaPrivacidad: "on",
};

describe("esquemaRegistro", () => {
  it("normaliza el correo a minúsculas y sin espacios", () => {
    expect(esquemaRegistro.parse(valido).correo).toBe("ana.perez@example.com");
  });

  it("exige aceptar la política de privacidad", () => {
    const { aceptaPrivacidad: _a, ...sin } = valido;
    expect(esquemaRegistro.safeParse(sin).success).toBe(false);
    expect(esquemaRegistro.safeParse({ ...valido, aceptaPrivacidad: "off" }).success).toBe(false);
  });

  it("el contacto comercial es opcional y por defecto está en falso", () => {
    expect(esquemaRegistro.parse(valido).aceptaContacto).toBe(false);
    expect(esquemaRegistro.parse({ ...valido, aceptaContacto: "on" }).aceptaContacto).toBe(true);
  });

  it("aplica la política de contraseña con el correo y el nombre", () => {
    expect(esquemaRegistro.safeParse({ ...valido, contrasena: "corta" }).success).toBe(false);
    const r = esquemaRegistro.safeParse({ ...valido, contrasena: "ana.perez@example.com" });
    expect(r.success).toBe(false);
  });

  it("no pide documento ni dirección y descarta campos desconocidos", () => {
    const r = esquemaRegistro.parse({ ...valido, documento: "12345678", rol: "admin" });
    expect(r).not.toHaveProperty("documento");
    expect(r).not.toHaveProperty("rol");
  });

  it("limita el largo del nombre y del correo", () => {
    expect(esquemaRegistro.safeParse({ ...valido, nombre: "A" }).success).toBe(false);
    expect(esquemaRegistro.safeParse({ ...valido, nombre: "x".repeat(121) }).success).toBe(false);
    expect(
      esquemaRegistro.safeParse({ ...valido, correo: `${"a".repeat(120)}@x.pe` }).success,
    ).toBe(false);
  });
});

describe("esquemaIngreso", () => {
  it("no aplica la política de contraseña al ingresar (solo que haya una)", () => {
    const r = esquemaIngreso.parse({ correo: "A@B.PE ", contrasena: "x" });
    expect(r.correo).toBe("a@b.pe");
    expect(esquemaIngreso.safeParse({ correo: "a@b.pe", contrasena: "" }).success).toBe(false);
  });
});

describe("versión de la política", () => {
  it("es una fecha ISO para registrar con qué texto se aceptó", () => {
    expect(VERSION_POLITICA_PRIVACIDAD).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
