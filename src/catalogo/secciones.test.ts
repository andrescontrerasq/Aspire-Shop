import { describe, expect, it } from "vitest";
import { PRODUCTOS_CATALOGO } from "./ejemplo";
import { enOferta, novedades } from "./secciones";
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
