import { describe, expect, it } from "vitest";
import { Dinero } from "@/dinero/dinero";
import { buscarProducto, type Catalogo } from "./catalogo";
import { DEPORTES_DE_EJEMPLO, PRODUCTOS_CATALOGO } from "./ejemplo";
import {
  coloresDe,
  hrefProducto,
  leerSeleccion,
  precioDesde,
  resolverSeleccion,
  tallasDe,
  textoNivel,
  textoColores,
} from "./producto";
import type { ProductoCatalogo, Sku } from "./tipos";

const sku = (
  talla: string,
  orden: number,
  color: string,
  nivel: Sku["nivel"] = "disponible",
): Sku => ({
  id: "00000000-0000-4000-8000-000000000000",
  codigo: `${talla}-${color}`,
  talla: { nombre: talla, orden },
  color: { nombre: color, hex: "#000000" },
  precio: null,
  precioAnterior: null,
  nivel,
});

const producto: ProductoCatalogo = {
  codigo: "T-1",
  nombre: "Polo",
  descripcion: "d",
  marca: "m",
  deportes: [],
  publico: "unisex",
  etiqueta: null,
  skus: [
    sku("L", 3, "Rojo"),
    sku("S", 1, "Rojo", "agotado"),
    sku("M", 2, "Rojo", "ultimas"),
    sku("S", 1, "Azul"),
    sku("M", 2, "Azul", "agotado"),
  ],
};

describe("coloresDe", () => {
  it("devuelve cada color una vez, en el orden en que aparece", () => {
    expect(coloresDe(producto).map((c) => c.nombre)).toEqual(["Rojo", "Azul"]);
  });
});

describe("tallasDe", () => {
  it("ordena por el orden del ERP (no alfabético) y trae el nivel de ese color", () => {
    expect(tallasDe(producto, "Rojo").map((t) => [t.nombre, t.nivel])).toEqual([
      ["S", "agotado"],
      ["M", "ultimas"],
      ["L", "disponible"],
    ]);
  });

  it("no lista una talla que no existe en ese color", () => {
    expect(tallasDe(producto, "Azul").map((t) => t.nombre)).toEqual(["S", "M"]);
  });

  it("ordena tallas numéricas por su orden, no como texto", () => {
    const p: ProductoCatalogo = {
      ...producto,
      skus: [sku("100", 3, "X"), sku("9", 1, "X"), sku("10", 2, "X")],
    };
    expect(tallasDe(p, "X").map((t) => t.nombre)).toEqual(["9", "10", "100"]);
  });

  it("un color inexistente no tiene tallas", () => {
    expect(tallasDe(producto, "Verde")).toEqual([]);
  });
});

describe("leerSeleccion (regla 6: parámetros de URL validados)", () => {
  it("acepta color y talla como texto", () => {
    expect(leerSeleccion({ color: "Rojo", talla: "M" })).toEqual({ color: "Rojo", talla: "M" });
  });

  it("descarta lo que no es texto, vacío o demasiado largo", () => {
    expect(leerSeleccion({ color: ["Rojo", "Azul"], talla: "x".repeat(41) })).toEqual({});
    expect(leerSeleccion({ color: "", talla: 3 })).toEqual({});
    expect(leerSeleccion({})).toEqual({});
  });
});

describe("resolverSeleccion", () => {
  it("sin parámetros toma el primer color y ninguna talla", () => {
    const r = resolverSeleccion(producto, {});
    expect(r.color.nombre).toBe("Rojo");
    expect(r.talla).toBeNull();
    expect(r.sku).toBeNull();
  });

  it("respeta un color y una talla válidos y encuentra el SKU", () => {
    const r = resolverSeleccion(producto, { color: "Azul", talla: "S" });
    expect(r.color.nombre).toBe("Azul");
    expect(r.sku?.codigo).toBe("S-Azul");
  });

  it("un color desconocido vuelve al primero y descarta la talla pedida", () => {
    const r = resolverSeleccion(producto, { color: "Verde", talla: "L" });
    expect(r.color.nombre).toBe("Rojo");
    expect(r.sku?.codigo).toBe("L-Rojo");
  });

  it("una talla que no existe en ese color se descarta", () => {
    const r = resolverSeleccion(producto, { color: "Azul", talla: "L" });
    expect(r.talla).toBeNull();
    expect(r.sku).toBeNull();
  });

  it("una talla agotada pedida por URL se resuelve, para mostrar «Agotado»", () => {
    expect(resolverSeleccion(producto, { color: "Rojo", talla: "S" }).sku?.nivel).toBe("agotado");
  });

  it("no confunde claves del prototipo con colores", () => {
    expect(
      resolverSeleccion(producto, { color: "__proto__", talla: "constructor" }).color.nombre,
    ).toBe("Rojo");
  });
});

describe("textos", () => {
  it("nombra los tres niveles sin mostrar cantidades (spec 4.6)", () => {
    expect(textoNivel("disponible")).toBe("Disponible");
    expect(textoNivel("ultimas")).toBe("Últimas unidades");
    expect(textoNivel("agotado")).toBe("Agotado");
  });

  it("singular y plural de colores", () => {
    expect(textoColores(1)).toBe("1 color");
    expect(textoColores(4)).toBe("4 colores");
  });
});

describe("precioDesde (la tarjeta muestra el menor precio del ERP)", () => {
  it("sin ningún precio no inventa uno", () => {
    expect(precioDesde(producto)).toBeNull();
  });

  it("toma el menor de los precios enviados e ignora los que faltan", () => {
    const conPrecios: ProductoCatalogo = {
      ...producto,
      skus: [
        { ...sku("S", 1, "Rojo"), precio: Dinero.desde("89.90") },
        { ...sku("M", 2, "Rojo"), precio: Dinero.desde("79.90") },
        sku("L", 3, "Rojo"),
      ],
    };
    expect(precioDesde(conPrecios)?.aTexto()).toBe("79.90");
  });
});

describe("hrefProducto", () => {
  it("arma la ruta con color y talla codificados", () => {
    expect(hrefProducto("EJ-001", { color: "Azul marino", talla: "M/L" })).toBe(
      "/producto/EJ-001?color=Azul+marino&talla=M%2FL",
    );
  });

  it("omite lo que no viene y codifica el código", () => {
    expect(hrefProducto("a b/c", {})).toBe("/producto/a%20b%2Fc");
    expect(hrefProducto("EJ-001", { color: "Rojo" })).toBe("/producto/EJ-001?color=Rojo");
  });
});

const catalogo: Catalogo = {
  productos: PRODUCTOS_CATALOGO,
  deportes: Object.values(DEPORTES_DE_EJEMPLO),
};

describe("catálogo de ejemplo", () => {
  it("encuentra por código exacto y devuelve undefined si no existe", () => {
    const primero = PRODUCTOS_CATALOGO[0]!;
    expect(buscarProducto(catalogo, primero.codigo)).toBe(primero);
    expect(buscarProducto(catalogo, "NO-EXISTE")).toBeUndefined();
    expect(buscarProducto(catalogo, "__proto__")).toBeUndefined();
  });

  it("los códigos y las combinaciones talla–color no se repiten", () => {
    const codigos = PRODUCTOS_CATALOGO.map((p) => p.codigo);
    expect(new Set(codigos).size).toBe(codigos.length);
    for (const p of PRODUCTOS_CATALOGO) {
      const combos = p.skus.map((s) => `${s.talla.nombre}|${s.color.nombre}`);
      expect(new Set(combos).size).toBe(combos.length);
      expect(new Set(p.skus.map((s) => s.codigo)).size).toBe(p.skus.length);
    }
  });

  it("no inventa precios: todos por confirmar hasta que los envíe el ERP", () => {
    expect(PRODUCTOS_CATALOGO.flatMap((p) => p.skus).every((s) => s.precio === null)).toBe(true);
  });

  it("la misma talla tiene el mismo orden dentro de un producto", () => {
    for (const p of PRODUCTOS_CATALOGO) {
      const orden = new Map<string, number>();
      for (const s of p.skus) {
        expect(orden.get(s.talla.nombre) ?? s.talla.orden).toBe(s.talla.orden);
        orden.set(s.talla.nombre, s.talla.orden);
      }
    }
  });

  it("al menos un producto tiene una talla agotada y otra con últimas unidades (para probar la ficha)", () => {
    const niveles = new Set(PRODUCTOS_CATALOGO.flatMap((p) => p.skus.map((s) => s.nivel)));
    expect(niveles).toEqual(new Set(["disponible", "ultimas", "agotado"]));
  });
});
