import { describe, expect, it } from "vitest";
import { deporteDeSlug, productosDeDeporte, type Catalogo } from "./catalogo";
import { DEPORTES_DE_EJEMPLO, PRODUCTOS_CATALOGO } from "./ejemplo";
import {
  conFiltro,
  filtrarProductos,
  hrefListado,
  leerFiltros,
  opcionesDeFiltro,
  ordenarProductos,
} from "./listado";

const nombres = (productos: readonly { nombre: string }[]) => productos.map((p) => p.nombre);
const catalogo: Catalogo = {
  productos: PRODUCTOS_CATALOGO,
  deportes: Object.values(DEPORTES_DE_EJEMPLO),
};
const running = productosDeDeporte(catalogo, "running");

describe("deporteDeSlug / productosDeDeporte", () => {
  it("reconoce solo los deportes del catálogo", () => {
    expect(deporteDeSlug(catalogo, "running")?.nombre).toBe("Running");
    expect(deporteDeSlug(catalogo, "voley")?.nombre).toBe("Vóley");
    expect(deporteDeSlug(catalogo, "natacion")).toBeUndefined();
    expect(deporteDeSlug(catalogo, "__proto__")).toBeUndefined();
    expect(deporteDeSlug(catalogo, "constructor")).toBeUndefined();
  });

  it("trae solo los productos de ese deporte; un deporte sin productos da lista vacía", () => {
    expect(nombres(running)).toEqual(["Zapatilla de running", "Short de entrenamiento"]);
    expect(productosDeDeporte(catalogo, "voley")).toEqual([]);
    expect(productosDeDeporte(catalogo, "futbol")).toHaveLength(1);
  });
});

describe("leerFiltros (regla 6: parámetros de URL validados)", () => {
  it("acepta talla, color, marca y orden", () => {
    expect(leerFiltros({ talla: "40", color: "Negro", marca: "X", orden: "nombre" })).toEqual({
      talla: "40",
      color: "Negro",
      marca: "X",
      orden: "nombre",
    });
  });

  it("descarta lo inválido: arreglos, vacío, largo, orden desconocido", () => {
    expect(
      leerFiltros({ talla: ["40", "41"], color: "", marca: "x".repeat(41), orden: "precio" }),
    ).toEqual({});
    expect(leerFiltros({})).toEqual({});
  });
});

describe("filtrarProductos", () => {
  it("sin filtros devuelve todo", () => {
    expect(filtrarProductos(running, {})).toHaveLength(2);
  });

  it("filtra por talla: solo productos que la tienen", () => {
    expect(nombres(filtrarProductos(running, { talla: "40" }))).toEqual(["Zapatilla de running"]);
    expect(nombres(filtrarProductos(running, { talla: "M" }))).toEqual(["Short de entrenamiento"]);
  });

  it("filtra por color", () => {
    expect(nombres(filtrarProductos(running, { color: "Gris" }))).toEqual([
      "Short de entrenamiento",
    ]);
  });

  it("talla y color deben darse juntos en un mismo SKU", () => {
    // Zapatilla: existe 38 en Azul y existe Negro, pero el 38 negro está agotado.
    expect(filtrarProductos(running, { talla: "38", color: "Azul" })).toHaveLength(1);
    expect(filtrarProductos(running, { talla: "38", color: "Negro" })).toHaveLength(0);
  });

  it("un SKU agotado no cuenta: no se ofrece lo que no se puede comprar", () => {
    expect(filtrarProductos(running, { talla: "43", color: "Negro" })).toHaveLength(0);
    expect(filtrarProductos(running, { talla: "43", color: "Azul" })).toHaveLength(1);
  });

  it("una talla o color que no existe da lista vacía", () => {
    expect(filtrarProductos(running, { talla: "99" })).toEqual([]);
    expect(filtrarProductos(running, { color: "Fucsia" })).toEqual([]);
  });

  it("filtra por marca exacta", () => {
    expect(filtrarProductos(running, { marca: "Marca de ejemplo" })).toHaveLength(2);
    expect(filtrarProductos(running, { marca: "Otra" })).toEqual([]);
  });

  it("no cambia la lista original", () => {
    const copia = [...running];
    filtrarProductos(running, { talla: "40" });
    expect(running).toEqual(copia);
  });
});

describe("ordenarProductos", () => {
  it("«destacados» (por defecto) respeta el orden del catálogo", () => {
    expect(nombres(ordenarProductos(running, undefined))).toEqual(nombres(running));
  });

  it("«nombre» ordena de la A a la Z", () => {
    expect(nombres(ordenarProductos(running, "nombre"))).toEqual([
      "Short de entrenamiento",
      "Zapatilla de running",
    ]);
  });

  it("no muta la lista original", () => {
    const copia = [...running];
    ordenarProductos(running, "nombre");
    expect(running).toEqual(copia);
  });
});

describe("opcionesDeFiltro", () => {
  it("lista las tallas agrupadas por producto y en su orden, sin repetir", () => {
    expect(opcionesDeFiltro(running).tallas).toEqual([
      "38",
      "39",
      "40",
      "41",
      "42",
      "43",
      "S",
      "M",
      "L",
      "XL",
    ]);
  });

  it("lista colores y marcas sin repetir, en orden de aparición", () => {
    const o = opcionesDeFiltro(running);
    expect(o.colores.map((c) => c.nombre)).toEqual(["Negro", "Azul", "Rojo", "Blanco", "Gris"]);
    expect(o.marcas).toEqual(["Marca de ejemplo"]);
  });

  it("sin productos no hay opciones", () => {
    expect(opcionesDeFiltro([])).toEqual({
      tallas: [],
      colores: [],
      marcas: [],
      publicos: [],
      hayPrecios: false,
    });
  });
});

describe("conFiltro (alternar una opción)", () => {
  it("elige una opción nueva", () => {
    expect(conFiltro({}, "talla", "40")).toEqual({ talla: "40" });
  });

  it("volver a elegir la misma la quita", () => {
    expect(conFiltro({ talla: "40", color: "Negro" }, "talla", "40")).toEqual({ color: "Negro" });
  });

  it("elegir otra del mismo grupo reemplaza la anterior", () => {
    expect(conFiltro({ talla: "40" }, "talla", "41")).toEqual({ talla: "41" });
  });
});

describe("hrefListado", () => {
  it("arma la ruta con los filtros codificados y omite el orden por defecto", () => {
    expect(hrefListado("running", { talla: "40", color: "Azul marino" })).toBe(
      "/deportes/running?talla=40&color=Azul+marino",
    );
    expect(hrefListado("running", { orden: "destacados" })).toBe("/deportes/running");
    expect(hrefListado("running", { orden: "nombre" })).toBe("/deportes/running?orden=nombre");
  });

  it("sin filtros es solo la ruta", () => {
    expect(hrefListado("futbol", {})).toBe("/deportes/futbol");
  });
});

describe("el catálogo de ejemplo cubre el listado", () => {
  it("hay productos en tres deportes y uno vacío para probar el estado sin resultados", () => {
    const con = new Set(PRODUCTOS_CATALOGO.flatMap((p) => p.deportes.map((d) => d.slug)));
    expect(con).toEqual(new Set(["running", "training", "futbol"]));
  });
});
