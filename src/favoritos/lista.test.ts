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

const todos = () => true;

describe("agregarFavorito", () => {
  it("pone el nuevo primero; guardar otra vez no lo mueve ni lo repite", () => {
    expect(agregarFavorito(["A"], "B", todos)).toEqual(["B", "A"]);
    expect(agregarFavorito(["A", "B"], "B", todos)).toEqual(["A", "B"]);
  });

  it("al llegar al máximo no agrega otro, pero uno ya guardado sigue bien", () => {
    expect(agregarFavorito(llenos, "OTRO", todos)).toBeNull();
    expect(agregarFavorito(llenos, "P-3", todos)).toEqual(llenos);
  });

  it("llena con productos retirados: salen ellos y entra el nuevo", () => {
    const enVenta = (c: string) => c !== "P-0" && c !== "P-7";
    const nueva = agregarFavorito(llenos, "OTRO", enVenta);
    expect(nueva).toHaveLength(MAX_FAVORITOS - 1);
    expect(nueva?.[0]).toBe("OTRO");
    expect(nueva).not.toContain("P-7");
  });

  it("no agrega si la cookie ya no cabe en un navegador", () => {
    const largos = Array.from({ length: 47 }, (_, i) => `${i}-`.padEnd(75, "x"));
    expect(agregarFavorito(largos, "z".repeat(80), todos)).toBeNull();
  });
});
