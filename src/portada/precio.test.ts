import { describe, expect, it } from "vitest";
import { Dinero } from "@/dinero/dinero";
import { textoPrecio } from "./precio";

describe("textoPrecio", () => {
  it("muestra el precio en soles cuando el ERP ya lo envió", () => {
    expect(textoPrecio(Dinero.desde("1299.9"))).toBe("S/ 1,299.90");
  });

  it("sin precio del ERP no inventa uno: indica que está por confirmar", () => {
    expect(textoPrecio(null)).toBe("Precio por confirmar");
  });
});
