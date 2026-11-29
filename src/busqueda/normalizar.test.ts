import { describe, expect, it } from "vitest";
import {
  MAX_CARACTERES,
  MAX_PALABRAS,
  alternativas,
  leerConsulta,
  normalizarTexto,
  palabrasDe,
} from "./normalizar";

describe("normalizarTexto", () => {
  it("pasa a minúsculas, quita tildes (también la ñ) y colapsa espacios", () => {
    expect(normalizarTexto("  ZAPATILLÁS  de   Pañuelo ")).toBe("zapatillas de panuelo");
  });

  it("los símbolos, los caracteres de control y los emojis separan palabras", () => {
    expect(normalizarTexto("zapatilla!! (running)")).toBe("zapatilla running");
    expect(normalizarTexto("a\u0000b\tc\nd")).toBe("a b c d");
    expect(normalizarTexto("polo 🏃 azul")).toBe("polo azul");
    expect(normalizarTexto("跑鞋")).toBe("");
  });

  it("mantiene los números (tallas y códigos)", () => {
    expect(normalizarTexto("EJ-ZAP-001 talla 42")).toBe("ej zap 001 talla 42");
  });
});

describe("palabrasDe", () => {
  it("devuelve las palabras normalizadas", () => {
    expect(palabrasDe("Zapatilla  AZUL")).toEqual(["zapatilla", "azul"]);
  });

  it(`no pasa de ${MAX_PALABRAS} palabras ni de 40 caracteres por palabra`, () => {
    expect(palabrasDe("a b c d e f g h i j")).toHaveLength(MAX_PALABRAS);
    expect(palabrasDe("x".repeat(100))[0]).toHaveLength(40);
  });
});

describe("alternativas (singular y sinónimos)", () => {
  it("incluye la palabra, su singular y los sinónimos", () => {
    expect(alternativas("zapatillas")).toEqual(expect.arrayContaining(["zapatillas", "zapatilla"]));
    expect(alternativas("tenis")).toContain("zapatilla");
    expect(alternativas("camisetas")).toContain("polo");
    expect(alternativas("balon")).toContain("pelota");
  });

  it("no recorta palabras cortas ni deja una palabra vacía", () => {
    expect(alternativas("gas")).toEqual(["gas"]);
    expect(alternativas("pelota")).toEqual(["pelota"]);
    expect(alternativas("s")).toEqual(["s"]);
  });

  it("una palabra del prototipo no activa sinónimos", () => {
    expect(alternativas("constructor")).toEqual(["constructor"]);
    expect(alternativas("proto")).toEqual(["proto"]);
  });
});

describe("leerConsulta (regla 6: el parámetro q es entrada externa)", () => {
  it("una consulta válida trae el texto limpio y sus palabras", () => {
    expect(leerConsulta("  Zapatillas  Running ")).toEqual({
      estado: "ok",
      texto: "Zapatillas Running",
      palabras: ["zapatillas", "running"],
    });
  });

  it.each([undefined, null, "", "   ", "!!!", "🏃", ["zapatilla", "polo"], 42, { q: "x" }])(
    "%j es una consulta vacía",
    (entrada) => {
      expect(leerConsulta(entrada)).toEqual({ estado: "vacia" });
    },
  );

  it(`más de ${MAX_CARACTERES} caracteres es una consulta demasiado larga`, () => {
    expect(leerConsulta("x".repeat(MAX_CARACTERES + 1))).toEqual({ estado: "larga" });
    expect(leerConsulta("x".repeat(MAX_CARACTERES)).estado).toBe("ok");
  });

  it("el texto para mostrar no trae caracteres de control", () => {
    const r = leerConsulta("zapa\u0000tilla\u0007");
    expect(r).toMatchObject({ estado: "ok", texto: "zapatilla" });
  });
});
