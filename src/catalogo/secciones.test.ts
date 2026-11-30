import { describe, expect, it } from "vitest";
import { PRODUCTOS_CATALOGO } from "./ejemplo";
import { enOferta, novedades, relacionados } from "./secciones";
import type { ProductoCatalogo } from "./tipos";

const base = PRODUCTOS_CATALOGO[0] as ProductoCatalogo;
const con = (codigo: string, etiqueta: ProductoCatalogo["etiqueta"]): ProductoCatalogo => ({
  ...base,
  codigo,
  etiqueta,
});
const surtido = [con("a", "oferta"), con("b", "nuevo"), con("c", null), con("d", "oferta")];

describe("secciones del catálogo", () => {
  it("ofertas: solo los productos con etiqueta de oferta, en su orden", () => {
    expect(enOferta(surtido).map((p) => p.codigo)).toEqual(["a", "d"]);
  });

  it("novedades: solo los productos con etiqueta de nuevo", () => {
    expect(novedades(surtido).map((p) => p.codigo)).toEqual(["b"]);
  });

  it("sin coincidencias dan lista vacía y no mutan la entrada", () => {
    const copia = [...surtido];
    expect(enOferta([con("c", null)])).toEqual([]);
    expect(novedades([])).toEqual([]);
    enOferta(surtido);
    expect(surtido).toEqual(copia);
  });
});

describe("relacionados de la ficha", () => {
  const deporte = (slug: string) => ({ slug, nombre: slug });
  const p = (
    codigo: string,
    slug: string,
    publico: ProductoCatalogo["publico"],
  ): ProductoCatalogo => ({ ...base, codigo, deportes: [deporte(slug)], publico });
  const actual = p("actual", "running", "mujer");
  const catalogo = [
    p("otro-deporte-mujer", "fútbol", "mujer"),
    p("mismo-hombre", "running", "hombre"),
    actual,
    p("mismo-mujer", "running", "mujer"),
    p("mismo-unisex", "running", "unisex"),
    p("otro-unisex", "training", "unisex"),
  ];

  it("excluye el producto actual y el público incompatible", () => {
    const codigos = relacionados(catalogo, actual).map((r) => r.codigo);
    expect(codigos).not.toContain("actual");
    expect(codigos).not.toContain("mismo-hombre");
  });

  it("pone primero el mismo deporte y conserva el orden del catálogo", () => {
    expect(relacionados(catalogo, actual).map((r) => r.codigo)).toEqual([
      "mismo-mujer",
      "mismo-unisex",
      "otro-deporte-mujer",
      "otro-unisex",
    ]);
  });

  it("un producto unisex se relaciona con hombre y mujer", () => {
    const unisex = p("u", "running", "unisex");
    const codigos = relacionados([...catalogo, unisex], unisex).map((r) => r.codigo);
    expect(codigos).toContain("mismo-hombre");
    expect(codigos).toContain("mismo-mujer");
  });

  it("respeta el máximo y devuelve vacío si no hay otros", () => {
    expect(relacionados(catalogo, actual, 2)).toHaveLength(2);
    expect(relacionados([actual], actual)).toEqual([]);
  });
});
