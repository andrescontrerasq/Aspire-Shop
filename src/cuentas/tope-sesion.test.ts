import { describe, expect, it } from "vitest";
import { superaElTopeAbsoluto, TOPE_ABSOLUTO_DIAS } from "./tope-sesion";

const ingreso = new Date("2026-12-01T10:00:00Z");
const dias = (n: number) => new Date(ingreso.getTime() + n * 24 * 60 * 60 * 1000);

describe("superaElTopeAbsoluto", () => {
  it("el tope es de 30 días", () => {
    expect(TOPE_ABSOLUTO_DIAS).toBe(30);
  });

  it("no lo supera antes de los 30 días", () => {
    expect(superaElTopeAbsoluto(ingreso, dias(29.99))).toBe(false);
    expect(superaElTopeAbsoluto(ingreso, ingreso)).toBe(false);
  });

  it("lo supera a los 30 días y después", () => {
    expect(superaElTopeAbsoluto(ingreso, dias(30))).toBe(true);
    expect(superaElTopeAbsoluto(ingreso, dias(90))).toBe(true);
  });
});
