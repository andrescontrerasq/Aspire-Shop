import { describe, expect, it } from "vitest";
import { Dinero } from "@/dinero/dinero";
import { PRODUCTOS_CATALOGO } from "./ejemplo";
import {
  conPublico,
  filtrarProductos,
  hrefListadoEn,
  leerFiltros,
  opcionesDeFiltro,
  ordenarProductos,
} from "./listado";
import type { ProductoCatalogo, Publico, Sku } from "./tipos";

const nombres = (productos: readonly { nombre: string }[]) => productos.map((p) => p.nombre);
const base = PRODUCTOS_CATALOGO[0] as ProductoCatalogo;

const sku = (codigo: string, precio: string | null, nivel: Sku["nivel"] = "disponible"): Sku => ({
  id: "00000000-0000-4000-8000-000000000000",
  codigo,
  talla: { nombre: "M", orden: 1 },
  color: { nombre: "Negro", hex: "#000000" },
  precio: precio === null ? null : Dinero.desde(precio),
  precioAnterior: null,
  nivel,
});
const producto = (nombre: string, publico: Publico, skus: Sku[]): ProductoCatalogo => ({
  ...base,
  codigo: nombre,
  nombre,
  publico,
  skus,
});

const surtido = [
  producto("Caro", "hombre", [sku("a", "200.00")]),
  producto("Barato", "mujer", [sku("b", "49.90")]),
  producto("Medio", "unisex", [sku("c", "120.00"), sku("c2", "99.00", "agotado")]),
  producto("Sin precio", "nina", [sku("d", null)]),
  producto("Agotado barato", "hombre", [sku("e", "10.00", "agotado")]),
];

describe("leerFiltros: público, rango y orden por precio", () => {
  it("acepta público, desde, hasta y los órdenes por precio", () => {
    expect(
      leerFiltros({ publico: "mujer", desde: "50", hasta: "150", orden: "precio-menor" }),
    ).toEqual({ publico: "mujer", desde: 50, hasta: 150, orden: "precio-menor" });
    expect(leerFiltros({ orden: "precio-mayor" })).toEqual({ orden: "precio-mayor" });
  });

  it("descarta lo inválido: público desconocido, decimales, negativos, texto, vacío, enormes", () => {
    expect(leerFiltros({ publico: "perro", desde: "1.5", hasta: "-3" })).toEqual({});
    expect(leerFiltros({ desde: "abc", hasta: "" })).toEqual({});
    expect(leerFiltros({ desde: "9999999", hasta: ["1", "2"] })).toEqual({});
    expect(leerFiltros({ publico: ["mujer", "hombre"] })).toEqual({});
    expect(leerFiltros({ publico: "unisex" })).toEqual({});
  });

  it("acepta el cero", () => {
    expect(leerFiltros({ desde: "0" })).toEqual({ desde: 0 });
  });
});

describe("filtrarProductos por público", () => {
  it("hombre y mujer incluyen lo unisex y no al otro público", () => {
    expect(nombres(filtrarProductos(surtido, { publico: "mujer" }))).toEqual(["Barato", "Medio"]);
    expect(nombres(filtrarProductos(surtido, { publico: "hombre" }))).toEqual([
      "Caro",
      "Medio",
      "Agotado barato",
    ]);
  });

  it("niña no trae niño ni mujer", () => {
    expect(nombres(filtrarProductos(surtido, { publico: "nina" }))).toEqual([
      "Medio",
      "Sin precio",
    ]);
  });

  it("se combina con el rango", () => {
    expect(nombres(filtrarProductos(surtido, { publico: "hombre", hasta: 150 }))).toEqual([
      "Medio",
    ]);
  });
});

describe("filtrarProductos por rango de precio", () => {
  it("incluye los extremos", () => {
    expect(nombres(filtrarProductos(surtido, { desde: 200 }))).toEqual(["Caro"]);
    expect(nombres(filtrarProductos(surtido, { hasta: 49 }))).toEqual([]);
    expect(nombres(filtrarProductos(surtido, { desde: 49, hasta: 50 }))).toEqual(["Barato"]);
  });

  it("un SKU agotado no cuenta: Medio vale 99 agotado y 120 disponible", () => {
    expect(nombres(filtrarProductos(surtido, { desde: 90, hasta: 110 }))).toEqual([]);
    expect(nombres(filtrarProductos(surtido, { desde: 110, hasta: 130 }))).toEqual(["Medio"]);
  });

  it("un producto sin precio no entra cuando hay rango", () => {
    expect(nombres(filtrarProductos(surtido, { desde: 0 }))).not.toContain("Sin precio");
  });

  it("desde mayor que hasta no da resultados", () => {
    expect(filtrarProductos(surtido, { desde: 300, hasta: 10 })).toEqual([]);
  });

  it("el precio y la talla deben darse en el mismo SKU", () => {
    const dos = producto("Dos", "unisex", [
      { ...sku("x", "30.00"), talla: { nombre: "S", orden: 1 } },
      { ...sku("y", "300.00"), talla: { nombre: "L", orden: 2 } },
    ]);
    expect(filtrarProductos([dos], { talla: "S", desde: 100 })).toEqual([]);
    expect(filtrarProductos([dos], { talla: "L", desde: 100 })).toEqual([dos]);
  });
});

describe("ordenarProductos por precio", () => {
  it("de menor a mayor, con los que no tienen precio al final", () => {
    expect(nombres(ordenarProductos(surtido, "precio-menor"))).toEqual([
      "Agotado barato",
      "Barato",
      "Medio",
      "Caro",
      "Sin precio",
    ]);
  });

  it("de mayor a menor, con los que no tienen precio al final", () => {
    expect(nombres(ordenarProductos(surtido, "precio-mayor"))).toEqual([
      "Caro",
      "Medio",
      "Barato",
      "Agotado barato",
      "Sin precio",
    ]);
  });

  it("no muta la lista original", () => {
    const copia = [...surtido];
    ordenarProductos(surtido, "precio-menor");
    expect(surtido).toEqual(copia);
  });
});

describe("opcionesDeFiltro: público y precios", () => {
  it("ofrece solo los públicos específicos que existen, en orden fijo, sin unisex", () => {
    expect(opcionesDeFiltro(surtido).publicos).toEqual(["hombre", "mujer", "nina"]);
    expect(opcionesDeFiltro([base]).publicos).toEqual([]);
  });

  it("dice si hay algún precio para ofrecer su orden y rango", () => {
    expect(opcionesDeFiltro(surtido).hayPrecios).toBe(true);
    expect(opcionesDeFiltro(PRODUCTOS_CATALOGO).hayPrecios).toBe(false);
  });
});

describe("conPublico", () => {
  it("elige, cambia y quita al repetir", () => {
    expect(conPublico({}, "mujer")).toEqual({ publico: "mujer" });
    expect(conPublico({ publico: "mujer", talla: "M" }, "hombre")).toEqual({
      publico: "hombre",
      talla: "M",
    });
    expect(conPublico({ publico: "mujer", talla: "M" }, "mujer")).toEqual({ talla: "M" });
  });
});

describe("hrefListadoEn", () => {
  it("arma público, rango y orden por precio; omite lo vacío", () => {
    expect(
      hrefListadoEn("/deportes/running", {
        publico: "mujer",
        desde: 0,
        hasta: 150,
        orden: "precio-menor",
      }),
    ).toBe("/deportes/running?publico=mujer&desde=0&hasta=150&orden=precio-menor");
    expect(hrefListadoEn("/mujer", {})).toBe("/mujer");
  });
});
