import { describe, expect, it } from "vitest";
import { claveDeCorreo, patronDeClavesDeCorreo } from "./limite-intentos";

/** Interpreta el patrón `LIKE` como lo haría PostgreSQL (solo `%`; la huella no trae `_`). */
function coincide(patron: string, clave: string): boolean {
  const regex = new RegExp(`^${patron.split("%").map(escapar).join(".*")}$`);
  return regex.test(clave);
}
function escapar(texto: string): string {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

describe("patronDeClavesDeCorreo (para borrar los intentos al anonimizar)", () => {
  const correo = "Ana.Perez@Example.com";

  it("abarca las claves de todas las acciones de ese correo", () => {
    const patron = patronDeClavesDeCorreo(correo);
    for (const accion of ["ingreso", "registro", "recuperacion", "verificacion"]) {
      expect(coincide(patron, claveDeCorreo(accion, correo))).toBe(true);
    }
  });

  it("ignora mayúsculas y espacios del correo, como la clave", () => {
    const patron = patronDeClavesDeCorreo("  ana.perez@example.com ");
    expect(coincide(patron, claveDeCorreo("ingreso", correo))).toBe(true);
  });

  it("no abarca las de otro correo ni las de Better Auth por IP", () => {
    const patron = patronDeClavesDeCorreo(correo);
    expect(coincide(patron, claveDeCorreo("ingreso", "luis@example.com"))).toBe(false);
    expect(coincide(patron, "127.0.0.1/sign-in/email")).toBe(false);
  });

  it("no guarda el correo en claro ni trae comodines de LIKE en la huella", () => {
    const patron = patronDeClavesDeCorreo(correo);
    expect(patron.toLowerCase()).not.toContain("example");
    expect(patron).toMatch(/^correo:%:[0-9a-f]{64}$/);
  });
});
