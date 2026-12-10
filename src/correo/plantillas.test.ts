import { describe, expect, it } from "vitest";
import { correoDeCuentaExistente, correoDeRecuperacion, correoDeVerificacion } from "./plantillas";

const datos = {
  para: "ana@example.com",
  nombre: "Ana Pérez Rojas",
  enlace: "https://t.pe/x?token=abc",
};

describe("plantillas de correo", () => {
  it("la verificación saluda con el primer nombre y lleva el enlace", () => {
    const m = correoDeVerificacion(datos);
    expect(m.para).toBe("ana@example.com");
    expect(m.texto).toContain("Hola Ana,");
    expect(m.texto).toContain(datos.enlace);
    expect(m.texto).not.toContain("Pérez");
  });

  it("la recuperación avisa que el enlace sirve una vez y vence", () => {
    const m = correoDeRecuperacion(datos);
    expect(m.asunto).toMatch(/contraseña/);
    expect(m.texto).toMatch(/una sola vez/);
    expect(m.texto).toContain(datos.enlace);
  });

  it("el aviso de cuenta existente lleva el enlace de ingreso y no un enlace de acción", () => {
    const m = correoDeCuentaExistente({
      para: datos.para,
      nombre: datos.nombre,
      enlaceIngreso: "https://t.pe/cuenta/ingresar",
    });
    expect(m.texto).toContain("https://t.pe/cuenta/ingresar");
    expect(m.texto).not.toContain("token=");
  });
});
