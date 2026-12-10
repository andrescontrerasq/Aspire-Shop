import { describe, expect, it } from "vitest";
import { errorDeContrasena } from "./contrasena";

const contexto = { correo: "ana.perez@example.com", nombre: "Ana Pérez" };

describe("errorDeContrasena", () => {
  it("acepta una frase larga sin reglas de composición", () => {
    expect(errorDeContrasena("camino al estadio nacional", contexto)).toBeNull();
  });

  it("exige al menos 10 caracteres", () => {
    expect(errorDeContrasena("corta123", contexto)).toMatch(/10/);
    expect(errorDeContrasena("1234567890x", contexto)).toBeNull();
  });

  it("rechaza más de 128 caracteres", () => {
    expect(errorDeContrasena("a1".repeat(65), contexto)).toMatch(/128/);
    expect(errorDeContrasena("a1".repeat(64), contexto)).toBeNull();
  });

  it("rechaza contraseñas muy comunes sin importar mayúsculas", () => {
    expect(errorDeContrasena("Contraseña123", contexto)).not.toBeNull();
    expect(errorDeContrasena("1234567890", contexto)).not.toBeNull();
    expect(errorDeContrasena("QWERTYUIOP", contexto)).not.toBeNull();
  });

  it("rechaza un solo carácter repetido", () => {
    expect(errorDeContrasena("aaaaaaaaaaaa", contexto)).not.toBeNull();
  });

  it("rechaza que sea el correo, su parte local o el nombre, ignorando mayúsculas y espacios", () => {
    expect(errorDeContrasena("ana.perez@example.com", contexto)).not.toBeNull();
    expect(
      errorDeContrasena("ANA.PEREZ.LIMA", { correo: "ana.perez.lima@x.pe", nombre: "Otra" }),
    ).not.toBeNull();
    expect(
      errorDeContrasena("ANA PÉREZ LIMA", { correo: "x@y.pe", nombre: "Ana Pérez Lima" }),
    ).not.toBeNull();
    expect(
      errorDeContrasena("anaperezlima", { correo: "x@y.pe", nombre: "Ana Pérez Lima" }),
    ).not.toBeNull();
  });

  it("permite que la contraseña contenga el nombre si no es igual a él", () => {
    expect(
      errorDeContrasena("ana.perez.2026!", { correo: "ana.perez@x.pe", nombre: "Ana Pérez" }),
    ).toBeNull();
  });
});
