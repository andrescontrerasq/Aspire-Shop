import { describe, expect, it } from "vitest";
import {
  DIAS_COMO_NUEVO,
  armarCatalogo,
  deporteDeSlug,
  etiquetaDe,
  productosDeDeporte,
  slugDe,
  type DatosCatalogo,
} from "./catalogo";

const AHORA = new Date("2026-12-10T12:00:00.000Z");
const dias = (n: number) => new Date(AHORA.getTime() - n * 86_400_000);

const RUNNING = "d0000000-0000-4000-8000-000000000001";
const TRAINING = "d0000000-0000-4000-8000-000000000002";

function datos(cambios: Partial<DatosCatalogo> = {}): DatosCatalogo {
  return {
    productos: [
      {
        id: "p1",
        codigo: "ZAP-001",
        nombre: "Zapatilla",
        descripcion: "Liviana.",
        marcaId: "m1",
        publico: "mujer",
        publicadoDesde: dias(60),
      },
    ],
    marcas: [{ id: "m1", nombre: "Aspire" }],
    deportesDeProducto: [{ productoId: "p1", deporteId: RUNNING, nombre: "Running" }],
    skus: [
      {
        id: "s1",
        productoId: "p1",
        codigo: "ZAP-001-40",
        tallaNombre: "40",
        tallaOrden: 2,
        colorNombre: "Rojo",
        colorHex: "#d32f2f",
        activo: true,
      },
      {
        id: "s2",
        productoId: "p1",
        codigo: "ZAP-001-39",
        tallaNombre: "39",
        tallaOrden: 1,
        colorNombre: "Rojo",
        colorHex: "#d32f2f",
        activo: true,
      },
    ],
    precios: [{ skuId: "s1", precio: "59.90", precioAnterior: null }],
    niveles: [{ skuId: "s1", nivel: "ultimas" }],
    ...cambios,
  };
}

describe("slugDe", () => {
  it("quita tildes y signos, y pasa a minúscula con guiones", () => {
    expect(slugDe("Fútbol")).toBe("futbol");
    expect(slugDe("Vóley Playa")).toBe("voley-playa");
    expect(slugDe("  Trail / Montaña! ")).toBe("trail-montana");
    expect(slugDe("¿?")).toBe("");
  });
});

describe("etiquetaDe", () => {
  const conAnterior = { precioAnterior: {} } as never;
  const sinAnterior = { precioAnterior: null } as never;

  it("«Nuevo» dentro de los días de la ventana y no después", () => {
    expect(etiquetaDe(dias(DIAS_COMO_NUEVO), [sinAnterior], AHORA)).toBe("nuevo");
    expect(etiquetaDe(dias(DIAS_COMO_NUEVO + 1), [sinAnterior], AHORA)).toBeNull();
  });

  it("sin fecha de publicación no hay «Nuevo»; una fecha futura tampoco", () => {
    expect(etiquetaDe(null, [sinAnterior], AHORA)).toBeNull();
    expect(etiquetaDe(dias(-1), [sinAnterior], AHORA)).toBeNull();
  });

  it("«Oferta» si algún SKU tiene precio anterior, y gana a «Nuevo»", () => {
    expect(etiquetaDe(dias(1), [sinAnterior, conAnterior], AHORA)).toBe("oferta");
  });
});

describe("armarCatalogo", () => {
  it("une producto, SKUs, precio, nivel, marca y deportes, con las tallas en orden del ERP", () => {
    const { productos } = armarCatalogo(datos(), AHORA);
    expect(productos).toHaveLength(1);
    const p = productos[0]!;
    expect(p).toMatchObject({
      codigo: "ZAP-001",
      marca: "Aspire",
      publico: "mujer",
      etiqueta: null,
      deportes: [{ slug: "running", nombre: "Running" }],
    });
    expect(p.skus.map((s) => s.talla.nombre)).toEqual(["39", "40"]);
    expect(p.skus[1]?.precio?.aTexto()).toBe("59.90");
    expect(p.skus[1]?.nivel).toBe("ultimas");
  });

  it("los colores salen en orden alfabético, tras la talla", () => {
    const base = datos().skus[0]!;
    const colores = ["Rojo", "Azul", "Negro"].map((nombre, i) => ({
      ...base,
      id: `c${String(i)}`,
      codigo: `Z-${nombre}`,
      colorNombre: nombre,
      tallaOrden: 1,
    }));
    const sku = armarCatalogo(datos({ skus: colores }), AHORA).productos[0]?.skus;
    expect(sku?.map((s) => s.color.nombre)).toEqual(["Azul", "Negro", "Rojo"]);
  });

  it("sin dato de disponibilidad un SKU cuenta como agotado, y sin precio queda sin precio", () => {
    const sku39 = armarCatalogo(datos(), AHORA).productos[0]?.skus[0];
    expect(sku39?.nivel).toBe("agotado");
    expect(sku39?.precio).toBeNull();
  });

  it("un nivel desconocido se trata como agotado (no se ofrece lo que no se confirmó)", () => {
    const sku = armarCatalogo(datos({ niveles: [{ skuId: "s1", nivel: "mucho" }] }), AHORA)
      .productos[0]?.skus[1];
    expect(sku?.nivel).toBe("agotado");
  });

  it("deja el precio anterior solo cuando viene, y la etiqueta pasa a «oferta»", () => {
    const { productos } = armarCatalogo(
      datos({ precios: [{ skuId: "s1", precio: "59.90", precioAnterior: "79.90" }] }),
      AHORA,
    );
    expect(productos[0]?.skus[1]?.precioAnterior?.aTexto()).toBe("79.90");
    expect(productos[0]?.etiqueta).toBe("oferta");
  });

  it("no incluye SKUs inactivos y omite el producto si ya no le queda ninguno activo", () => {
    const inactivos = datos().skus.map((s) => ({ ...s, activo: false }));
    expect(armarCatalogo(datos({ skus: inactivos }), AHORA).productos).toEqual([]);
    const uno = datos().skus.map((s, i) => ({ ...s, activo: i === 0 }));
    expect(armarCatalogo(datos({ skus: uno }), AHORA).productos[0]?.skus).toHaveLength(1);
  });

  it("un SKU sin talla ni color (un balón) se muestra como talla y color únicos", () => {
    const balon = datos({
      skus: [
        {
          id: "s9",
          productoId: "p1",
          codigo: "BAL-001",
          tallaNombre: null,
          tallaOrden: null,
          colorNombre: null,
          colorHex: null,
          activo: true,
        },
      ],
    });
    const sku = armarCatalogo(balon, AHORA).productos[0]?.skus[0];
    expect(sku?.talla).toEqual({ nombre: "Única", orden: 0 });
    expect(sku?.color.nombre).toBe("Único");
  });

  it("un color sin hex usa un gris neutro", () => {
    const sin = datos().skus.map((s) => ({ ...s, colorHex: null }));
    expect(armarCatalogo(datos({ skus: sin }), AHORA).productos[0]?.skus[0]?.color.hex).toBe(
      "#8c8f98",
    );
  });

  it("marca ausente o desconocida queda en null; una descripción nula, en texto vacío", () => {
    const base = datos().productos[0]!;
    const sinMarca = datos({ productos: [{ ...base, marcaId: null, descripcion: null }] });
    const p = armarCatalogo(sinMarca, AHORA).productos[0];
    expect(p?.marca).toBeNull();
    expect(p?.descripcion).toBe("");
    const huerfana = datos({ productos: [{ ...base, marcaId: "no-existe" }] });
    expect(armarCatalogo(huerfana, AHORA).productos[0]?.marca).toBeNull();
  });

  it("un público inesperado se trata como unisex", () => {
    const base = datos().productos[0]!;
    const raro = datos({ productos: [{ ...base, publico: "otro" }] });
    expect(armarCatalogo(raro, AHORA).productos[0]?.publico).toBe("unisex");
  });

  it("los deportes son solo los que tienen productos a la venta, en orden alfabético", () => {
    const base = datos();
    const dos = datos({
      productos: [...base.productos, { ...base.productos[0]!, id: "p2", codigo: "POL-002" }],
      deportesDeProducto: [
        { productoId: "p1", deporteId: TRAINING, nombre: "Training" },
        { productoId: "p1", deporteId: RUNNING, nombre: "Running" },
        { productoId: "p2", deporteId: TRAINING, nombre: "Training" },
        { productoId: "p3", deporteId: "d0000000-0000-4000-8000-000000000003", nombre: "Vóley" },
      ],
      skus: [...base.skus, { ...base.skus[0]!, id: "s3", productoId: "p2", codigo: "POL-002-M" }],
    });
    const catalogo = armarCatalogo(dos, AHORA);
    expect(catalogo.deportes.map((d) => d.slug)).toEqual(["running", "training"]);
    expect(productosDeDeporte(catalogo, "training").map((p) => p.codigo)).toEqual([
      "POL-002",
      "ZAP-001",
    ]);
    expect(deporteDeSlug(catalogo, "voley")).toBeUndefined();
  });

  it("dos deportes con la misma URL: gana uno y el otro no se publica", () => {
    const repetido = datos({
      deportesDeProducto: [
        { productoId: "p1", deporteId: RUNNING, nombre: "Fútbol" },
        { productoId: "p1", deporteId: TRAINING, nombre: "Futbol" },
      ],
    });
    const catalogo = armarCatalogo(repetido, AHORA);
    expect(catalogo.deportes.map((d) => d.slug)).toEqual(["futbol"]);
    expect(catalogo.productos[0]?.deportes).toHaveLength(1);
  });

  it("un producto sin deportes se puede comprar pero no aparece en ningún listado", () => {
    const sin = datos({ deportesDeProducto: [] });
    const catalogo = armarCatalogo(sin, AHORA);
    expect(catalogo.productos).toHaveLength(1);
    expect(catalogo.deportes).toEqual([]);
  });

  it("ordena los productos por código", () => {
    const base = datos();
    const orden = datos({
      productos: [
        { ...base.productos[0]!, id: "p2", codigo: "B-2" },
        { ...base.productos[0]!, id: "p1", codigo: "A-1" },
      ],
      skus: [
        { ...base.skus[0]!, id: "s1", productoId: "p1", codigo: "A-1-40" },
        { ...base.skus[0]!, id: "s2", productoId: "p2", codigo: "B-2-40" },
      ],
    });
    expect(armarCatalogo(orden, AHORA).productos.map((p) => p.codigo)).toEqual(["A-1", "B-2"]);
  });
});

describe("armarCatalogo: fotos principales", () => {
  const ID_ROJO = "c0000000-0000-4000-8000-0000000000a1";
  const FOTO_ROJA = "f0000000-0000-4000-8000-0000000000a1";
  const HASH = "a".repeat(64);
  const foto = (colorId: string | null, fotoId = FOTO_ROJA) => ({
    productoId: "p1",
    colorId,
    fotoId,
    hash: HASH,
    ancho: 1200,
    alto: 900,
  });

  function conColores(fotos: DatosCatalogo["fotos"]): DatosCatalogo {
    const base = datos();
    return {
      ...base,
      skus: base.skus.map((s) => ({ ...s, colorId: s.colorNombre === "Rojo" ? ID_ROJO : null })),
      fotos,
    };
  }

  it("une la foto al color que corresponde, con su clave de archivo", () => {
    const rojo = armarCatalogo(conColores([foto(ID_ROJO)]), AHORA).productos[0]!.skus.find(
      (s) => s.color.nombre === "Rojo",
    )!;
    expect(rojo.color.foto).toEqual({ clave: `${FOTO_ROJA}-${HASH}.jpg`, ancho: 1200, alto: 900 });
  });

  it("sin foto para ese color queda en null (se muestra el marcador)", () => {
    const skus = armarCatalogo(conColores([]), AHORA).productos[0]!.skus;
    expect(skus.every((s) => s.color.foto === null)).toBe(true);
  });

  it("la foto de otro color o de otro producto no se asigna", () => {
    const otro = foto("c0000000-0000-4000-8000-0000000000b2");
    const ajena = { ...foto(ID_ROJO), productoId: "otro" };
    const skus = armarCatalogo(conColores([otro, ajena]), AHORA).productos[0]!.skus;
    expect(skus.every((s) => !s.color.foto)).toBe(true);
  });

  it("un producto sin variantes toma la foto sin color", () => {
    const base = datos();
    const unico = {
      ...base,
      skus: [
        {
          id: "s9",
          productoId: "p1",
          codigo: "BAL-001",
          tallaNombre: null,
          tallaOrden: null,
          colorId: null,
          colorNombre: null,
          colorHex: null,
          activo: true,
        },
      ],
      fotos: [foto(null)],
    };
    const sku = armarCatalogo(unico, AHORA).productos[0]!.skus[0]!;
    expect(sku.color.nombre).toBe("Único");
    expect(sku.color.foto?.clave).toBe(`${FOTO_ROJA}-${HASH}.jpg`);
  });
});
