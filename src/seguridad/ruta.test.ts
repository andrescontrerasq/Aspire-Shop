import { describe, expect, it } from "vitest";
import { tieneCodificacionValida } from "./ruta";

describe("tieneCodificacionValida", () => {
  it.each(["/", "/producto/EJ-001", "/producto/a%20b", "/producto/%C3%B1", "/a%2Fb"])(
    "acepta %s",
    (ruta) => {
      expect(tieneCodificacionValida(ruta)).toBe(true);
    },
  );

  it.each(["/producto/%E0%A4%A", "/producto/%", "/producto/abc%ZZ", "/producto/%FF", "/%C3"])(
    "rechaza %s (Next respondería 500 sin registro)",
    (ruta) => {
      expect(tieneCodificacionValida(ruta)).toBe(false);
    },
  );
});
