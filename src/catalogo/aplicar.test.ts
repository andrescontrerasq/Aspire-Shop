import { describe, expect, it } from "vitest";
import { precioAnteriorValido } from "./aplicar";

describe("precioAnteriorValido (precio tachado real, INDECOPI)", () => {
  it("conserva el anterior solo si es mayor que el precio", () => {
    expect(precioAnteriorValido("79.90", "99.90")).toBe("99.90");
  });

  it("descarta uno igual o menor: nunca se muestra un tachado falso", () => {
    expect(precioAnteriorValido("79.90", "79.90")).toBeNull();
    expect(precioAnteriorValido("79.90", "59.90")).toBeNull();
  });

  it("sin anterior queda nulo", () => {
    expect(precioAnteriorValido("79.90", null)).toBeNull();
  });

  it("compara como decimal, no como texto", () => {
    expect(precioAnteriorValido("9.90", "10.00")).toBe("10.00");
    expect(precioAnteriorValido("100.00", "99.90")).toBeNull();
  });
});
