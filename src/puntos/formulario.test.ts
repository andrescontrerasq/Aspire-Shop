import { describe, expect, it } from "vitest";
import { esquemaInscripcion, esquemaParametros } from "./formulario";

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
