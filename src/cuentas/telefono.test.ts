import { describe, expect, it } from "vitest";
import { normalizarTelefono } from "./telefono";

describe("normalizarTelefono", () => {
  it("normaliza un celular peruano a +51 y 9 dígitos", () => {
    expect(normalizarTelefono("987654321")).toBe("+51987654321");
    expect(normalizarTelefono("987 654 321")).toBe("+51987654321");
    expect(normalizarTelefono("+51 987-654-321")).toBe("+51987654321");
    expect(normalizarTelefono("51987654321")).toBe("+51987654321");
  });

  it("rechaza lo que no es un celular peruano", () => {
    expect(normalizarTelefono("887654321")).toBeNull(); // no empieza con 9
    expect(normalizarTelefono("98765432")).toBeNull();
    expect(normalizarTelefono("9876543210")).toBeNull();
    expect(normalizarTelefono("+1 987654321")).toBeNull();
    expect(normalizarTelefono("98765abc1")).toBeNull();
    expect(normalizarTelefono("")).toBeNull();
  });
});
