import { describe, expect, it } from "vitest";
import { esquemaInscripcion, esquemaParametros, esquemaPuntosACanjear } from "./formulario";

describe("esquemaInscripcion", () => {
  it("exige la casilla marcada y la versión mostrada", () => {
    expect(esquemaInscripcion.safeParse({ version: "v1", acepta: "on" }).success).toBe(true);
    for (const mal of [
      { version: "v1", acepta: "" },
      { version: "v1" },
      { version: "", acepta: "on" },
      { version: "v".repeat(41), acepta: "on" },
    ]) {
      expect(esquemaInscripcion.safeParse(mal).success).toBe(false);
    }
  });
});

it("los parámetros mal formados se ignoran", () => {
  expect(esquemaParametros.parse({ listo: "1", terminos: ["1", "1"] })).toEqual({
    listo: true,
    terminos: false,
  });
  expect(esquemaParametros.parse({})).toEqual({ listo: false, terminos: false });
});

it("los puntos a canjear son un entero positivo", () => {
  expect(esquemaPuntosACanjear.parse({ puntos: " 250 " })).toEqual({ puntos: 250 });
  for (const puntos of ["", "0", "-5", "1.5", "1e3", "12345678", "abc"]) {
    expect(esquemaPuntosACanjear.safeParse({ puntos }).success).toBe(false);
  }
});
