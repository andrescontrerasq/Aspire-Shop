import { describe, expect, it } from "vitest";
import { MAX_FAVORITOS, agregarFavorito, leerFavoritos } from "./lista";

const llenos = Array.from({ length: MAX_FAVORITOS }, (_, i) => `P-${i}`);

describe("leerFavoritos", () => {
  it("conserva el orden y quita los repetidos", () => {
    expect(leerFavoritos('["B","A","B"]')).toEqual(["B", "A"]);
  });

  it.each([
    ["sin cookie", undefined],
    ["texto roto", "[no"],
    ["otra forma", '{"a":1}'],
    ["demasiado larga", JSON.stringify(["x".repeat(5000)])],
  ])("%s: lista vacía", (_, valor) => {
    expect(leerFavoritos(valor)).toEqual([]);
  });

  it("descarta lo inválido y corta en el máximo", () => {
    expect(leerFavoritos(JSON.stringify([1, "", null, "x".repeat(81), "A"]))).toEqual(["A"]);
    expect(leerFavoritos(JSON.stringify([...llenos, "SOBRA"]))).toEqual(llenos);
  });
});

describe("agregarFavorito", () => {
  it("pone el nuevo primero; guardar otra vez no lo mueve ni lo repite", () => {
    expect(agregarFavorito(["A"], "B")).toEqual(["B", "A"]);
    expect(agregarFavorito(["A", "B"], "B")).toEqual(["A", "B"]);
  });

  it("al llegar al máximo no agrega otro, pero uno ya guardado sigue bien", () => {
    expect(agregarFavorito(llenos, "OTRO")).toBeNull();
    expect(agregarFavorito(llenos, "P-3")).toEqual(llenos);
  });

  it("no agrega si la cookie ya no cabe en un navegador", () => {
    const largos = Array.from({ length: 47 }, (_, i) => `${i}-`.padEnd(75, "x"));
    expect(agregarFavorito(largos, "z".repeat(80))).toBeNull();
  });
});
