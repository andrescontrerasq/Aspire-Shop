import { describe, expect, it } from "vitest";
import { buscarSku as buscarEn, type Catalogo } from "@/catalogo/catalogo";
import { DEPORTES_DE_EJEMPLO, PRODUCTOS_CATALOGO } from "@/catalogo/ejemplo";
import type { ProductoCatalogo, Sku } from "@/catalogo/tipos";
import { Dinero } from "@/dinero/dinero";
import {
  MAX_LINEAS,
  MAX_POR_LINEA,
  agregar,
  cambiarCantidad,
  cantidadTotal,
  quitar,
  resolver,
  type Carrito,
} from "./carrito";

const ZAP_40 = "EJ-ZAP-001-NEGRO-40"; // disponible
const ZAP_38 = "EJ-ZAP-001-NEGRO-38"; // agotado
const PEL_5 = "EJ-PEL-004-BLANCO-5";

describe("agregar", () => {
  it("agrega una línea nueva con la cantidad pedida (1 por defecto)", () => {
    expect(agregar([], ZAP_40)).toEqual([{ sku: ZAP_40, cantidad: 1 }]);
    expect(agregar([], ZAP_40, 3)).toEqual([{ sku: ZAP_40, cantidad: 3 }]);
  });

  it("suma a una línea existente sin duplicarla", () => {
    const carrito = agregar(agregar([], ZAP_40, 2), ZAP_40, 3);
    expect(carrito).toEqual([{ sku: ZAP_40, cantidad: 5 }]);
  });

  it("no pasa del máximo por línea", () => {
    expect(agregar([{ sku: ZAP_40, cantidad: 8 }], ZAP_40, 5)).toEqual([
      { sku: ZAP_40, cantidad: MAX_POR_LINEA },
    ]);
    expect(agregar([], ZAP_40, 999)).toEqual([{ sku: ZAP_40, cantidad: MAX_POR_LINEA }]);
  });

  it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    "ignora una cantidad inválida (%s)",
    (cantidad) => {
      expect(agregar([], ZAP_40, cantidad)).toEqual([]);
    },
  );

  it("no admite más de 50 líneas, pero sí sumar a las existentes", () => {
    const lleno: Carrito = Array.from({ length: MAX_LINEAS }, (_, i) => ({
      sku: `SKU-${i}`,
      cantidad: 1,
    }));
    expect(agregar(lleno, "SKU-NUEVO")).toEqual(lleno);
    expect(agregar(lleno, "SKU-0")[0]).toEqual({ sku: "SKU-0", cantidad: 2 });
  });

  it("no modifica el carrito original", () => {
    const original: Carrito = [{ sku: ZAP_40, cantidad: 1 }];
    agregar(original, ZAP_40);
    expect(original).toEqual([{ sku: ZAP_40, cantidad: 1 }]);
  });
});

describe("cambiarCantidad", () => {
  const base: Carrito = [{ sku: ZAP_40, cantidad: 2 }];

  it("fija la cantidad", () => {
    expect(cambiarCantidad(base, ZAP_40, 4)).toEqual([{ sku: ZAP_40, cantidad: 4 }]);
  });

  it("0 o menos quita la línea", () => {
    expect(cambiarCantidad(base, ZAP_40, 0)).toEqual([]);
    expect(cambiarCantidad(base, ZAP_40, -3)).toEqual([]);
  });

  it("respeta el máximo por línea", () => {
    expect(cambiarCantidad(base, ZAP_40, 50)).toEqual([{ sku: ZAP_40, cantidad: MAX_POR_LINEA }]);
  });

  it("un SKU que no está en el carrito no lo agrega", () => {
    expect(cambiarCantidad(base, PEL_5, 2)).toEqual(base);
  });

  it("una cantidad que no es entera no cambia nada", () => {
    expect(cambiarCantidad(base, ZAP_40, 2.5)).toEqual(base);
    expect(cambiarCantidad(base, ZAP_40, Number.NaN)).toEqual(base);
  });
});

describe("quitar / cantidadTotal", () => {
  it("quita solo esa línea", () => {
    const carrito: Carrito = [
      { sku: ZAP_40, cantidad: 1 },
      { sku: PEL_5, cantidad: 2 },
    ];
    expect(quitar(carrito, ZAP_40)).toEqual([{ sku: PEL_5, cantidad: 2 }]);
  });

  it("cuenta las unidades de todas las líneas", () => {
    expect(cantidadTotal([])).toBe(0);
    expect(
      cantidadTotal([
        { sku: ZAP_40, cantidad: 1 },
        { sku: PEL_5, cantidad: 4 },
      ]),
    ).toBe(5);
  });
});

const catalogo: Catalogo = {
  productos: PRODUCTOS_CATALOGO,
  deportes: Object.values(DEPORTES_DE_EJEMPLO),
};
const buscarSku = (codigo: string) => buscarEn(catalogo, codigo);

describe("buscarSku (catálogo de ejemplo)", () => {
  it("encuentra el SKU con su producto y devuelve undefined si no existe", () => {
    const r = buscarSku(ZAP_40);
    expect(r?.producto.codigo).toBe("EJ-ZAP-001");
    expect(r?.sku.talla.nombre).toBe("40");
    expect(buscarSku("NO-EXISTE")).toBeUndefined();
    expect(buscarSku("__proto__")).toBeUndefined();
  });

  it("los códigos de SKU no se repiten entre productos", () => {
    const codigos = PRODUCTOS_CATALOGO.flatMap((p) => p.skus.map((s) => s.codigo));
    expect(new Set(codigos).size).toBe(codigos.length);
  });
});

describe("resolver", () => {
  const sku = (codigo: string, precio: string | null, nivel: Sku["nivel"] = "disponible"): Sku => ({
    id: "00000000-0000-4000-8000-000000000000",
    codigo,
    talla: { nombre: "M", orden: 1 },
    color: { nombre: "Rojo", hex: "#d6372d" },
    precio: precio === null ? null : Dinero.desde(precio),
    precioAnterior: null,
    nivel,
  });
  const producto = (skus: Sku[]): ProductoCatalogo => ({
    codigo: "P",
    nombre: "Polo",
    descripcion: "d",
    marca: "m",
    deportes: [],
    publico: "unisex",
    etiqueta: null,
    skus,
  });
  const falso = (skus: Sku[]) => {
    const p = producto(skus);
    return (codigo: string) => {
      const s = skus.find((x) => x.codigo === codigo);
      return s ? { producto: p, sku: s } : undefined;
    };
  };

  it("suma subtotales con aritmética decimal exacta (3 × 79.90 + 2 × 0.10)", () => {
    const buscar = falso([sku("A", "79.90"), sku("B", "0.10")]);
    const r = resolver(
      [
        { sku: "A", cantidad: 3 },
        { sku: "B", cantidad: 2 },
      ],
      buscar,
    );
    expect(r.lineas.map((l) => l.subtotal?.aTexto())).toEqual(["239.70", "0.20"]);
    expect(r.total?.aTexto()).toBe("239.90");
  });

  it("si falta el precio de una línea disponible, el total es «por confirmar» (null)", () => {
    const buscar = falso([sku("A", "10.00"), sku("B", null)]);
    const r = resolver(
      [
        { sku: "A", cantidad: 1 },
        { sku: "B", cantidad: 1 },
      ],
      buscar,
    );
    expect(r.total).toBeNull();
    expect(r.lineas[0]?.subtotal?.aTexto()).toBe("10.00");
    expect(r.lineas[1]?.subtotal).toBeNull();
  });

  it("una línea agotada no es disponible y no entra en el total", () => {
    const buscar = falso([sku("A", "10.00"), sku("B", "99.00", "agotado")]);
    const r = resolver(
      [
        { sku: "A", cantidad: 2 },
        { sku: "B", cantidad: 1 },
      ],
      buscar,
    );
    expect(r.lineas.map((l) => l.disponible)).toEqual([true, false]);
    expect(r.total?.aTexto()).toBe("20.00");
    expect(r.hayNoDisponibles).toBe(true);
  });

  it("descarta los SKU que ya no existen en el catálogo", () => {
    const r = resolver([{ sku: "FANTASMA", cantidad: 1 }], falso([]));
    expect(r.lineas).toEqual([]);
    expect(r.total).toBeNull();
  });

  it("carrito vacío: sin líneas y sin total", () => {
    expect(resolver([], falso([]))).toEqual({
      lineas: [],
      total: null,
      hayNoDisponibles: false,
      retiradas: 0,
    });
  });

  it("solo con líneas agotadas no hay total", () => {
    const r = resolver([{ sku: "B", cantidad: 1 }], falso([sku("B", "5.00", "agotado")]));
    expect(r.total).toBeNull();
  });

  it("con el catálogo real de ejemplo (sin precios) el total queda por confirmar", () => {
    const r = resolver([{ sku: ZAP_40, cantidad: 2 }], buscarSku);
    expect(r.lineas).toHaveLength(1);
    expect(r.lineas[0]?.disponible).toBe(true);
    expect(r.total).toBeNull();
    expect(resolver([{ sku: ZAP_38, cantidad: 1 }], buscarSku).lineas[0]?.disponible).toBe(false);
  });
});

describe("resolver: productos que ya no existen", () => {
  it("cuenta las unidades que ya no están en el catálogo, sin mostrarlas como líneas", () => {
    const r = resolver(
      [
        { sku: "FANTASMA", cantidad: 2 },
        { sku: "OTRO", cantidad: 1 },
      ],
      () => undefined,
    );
    expect(r.lineas).toEqual([]);
    expect(r.retiradas).toBe(3);
  });

  it("sin productos retirados el conteo es cero", () => {
    expect(resolver([], () => undefined).retiradas).toBe(0);
  });
});
