import { describe, expect, it } from "vitest";
import { PRODUCTOS_CATALOGO } from "@/catalogo/ejemplo";
import { construirMapa } from "./mapa";

const SITIO = "https://tienda.example.pe";
const producto = PRODUCTOS_CATALOGO[0]!;
const urls = (catalogo: Parameters<typeof construirMapa>[1]) =>
  construirMapa(SITIO, catalogo).map((e) => e.url);

describe("construirMapa", () => {
  it("trae la portada, los listados, los deportes, las fichas y las páginas informativas", () => {
    const mapa = urls({
      productos: [producto],
      deportes: [{ slug: "futbol", nombre: "Fútbol" }],
    });
    expect(mapa[0]).toBe(`${SITIO}/`);
    expect(mapa).toEqual(
      expect.arrayContaining([
        `${SITIO}/productos`,
        `${SITIO}/deportes/futbol`,
        `${SITIO}/producto/${producto.codigo}`,
        `${SITIO}/tiendas`,
      ]),
    );
    expect(new Set(mapa).size).toBe(mapa.length);
  });

  it("un producto agotado sigue en el mapa", () => {
    const agotado = {
      ...producto,
      skus: producto.skus.map((s) => ({ ...s, nivel: "agotado" as const })),
    };
    expect(urls({ productos: [agotado], deportes: [] })).toContain(
      `${SITIO}/producto/${producto.codigo}`,
    );
  });

  it("codifica los códigos raros, que si no romperían la dirección o el XML", () => {
    const raro = { ...producto, codigo: "A/B&C <1>" };
    expect(urls({ productos: [raro], deportes: [] })).toContain(
      `${SITIO}/producto/A%2FB%26C%20%3C1%3E`,
    );
  });
});
