import type { ProductoCatalogo, Sku } from "@/catalogo/tipos";
import { Dinero } from "@/dinero/dinero";

// El carrito guarda solo SKU y cantidad: nunca precios ni nombres. La tienda no decide un precio
// (regla de oro 2): los precios salen del catálogo y el ERP los confirma al pagar. Las funciones
// son puras: devuelven un carrito nuevo y nunca modifican el recibido.

/** Tope de líneas de `POST /v1/disponibilidad` (spec 5.2). */
export const MAX_LINEAS = 50;
/** Propuesta: el stock real lo confirma el ERP al pagar (`sin_stock`); aquí solo hay niveles. */
export const MAX_POR_LINEA = 10;

export type LineaCarrito = { sku: string; cantidad: number };
export type Carrito = readonly LineaCarrito[];

const esCantidad = (valor: number) => Number.isInteger(valor) && valor > 0;

export function agregar(carrito: Carrito, sku: string, cantidad = 1): Carrito {
  if (!esCantidad(cantidad)) return carrito;
  const existente = carrito.find((linea) => linea.sku === sku);
  if (existente) {
    const nueva = Math.min(existente.cantidad + cantidad, MAX_POR_LINEA);
    return carrito.map((linea) => (linea === existente ? { sku, cantidad: nueva } : linea));
  }
  if (carrito.length >= MAX_LINEAS) return carrito;
  return [...carrito, { sku, cantidad: Math.min(cantidad, MAX_POR_LINEA) }];
}

export function cambiarCantidad(carrito: Carrito, sku: string, cantidad: number): Carrito {
  if (!Number.isInteger(cantidad)) return carrito;
  if (!carrito.some((linea) => linea.sku === sku)) return carrito;
  if (cantidad <= 0) return quitar(carrito, sku);
  const nueva = Math.min(cantidad, MAX_POR_LINEA);
  return carrito.map((linea) => (linea.sku === sku ? { sku, cantidad: nueva } : linea));
}

export function quitar(carrito: Carrito, sku: string): Carrito {
  return carrito.filter((linea) => linea.sku !== sku);
}

export function cantidadTotal(carrito: Carrito): number {
  return carrito.reduce((suma, linea) => suma + linea.cantidad, 0);
}

export type LineaResuelta = {
  sku: Sku;
  producto: ProductoCatalogo;
  cantidad: number;
  /** Un SKU agotado se muestra pero no se compra ni suma al total. */
  disponible: boolean;
  /** Precio del ERP × cantidad; null si el ERP aún no envió precio. */
  subtotal: Dinero | null;
};

export type CarritoResuelto = {
  lineas: LineaResuelta[];
  /** null = «Total por confirmar»: no hay líneas disponibles o a alguna le falta el precio. */
  total: Dinero | null;
  hayNoDisponibles: boolean;
  /** Unidades guardadas de productos que ya no están en el catálogo (no se muestran ni se compran). */
  retiradas: number;
};

type BuscarSku = (codigo: string) => { producto: ProductoCatalogo; sku: Sku } | undefined;

/** Cruza el carrito con el catálogo: aparta los SKU que ya no existen y calcula los subtotales. */
export function resolver(carrito: Carrito, buscar: BuscarSku): CarritoResuelto {
  const lineas: LineaResuelta[] = [];
  let retiradas = 0;
  for (const { sku: codigo, cantidad } of carrito) {
    const encontrado = buscar(codigo);
    if (!encontrado) {
      retiradas += cantidad;
      continue;
    }
    const { sku, producto } = encontrado;
    lineas.push({
      sku,
      producto,
      cantidad,
      disponible: sku.nivel !== "agotado",
      subtotal: sku.precio ? sku.precio.multiplicar(cantidad) : null,
    });
  }

  const comprables = lineas.filter((linea) => linea.disponible);
  const subtotales = comprables.map((linea) => linea.subtotal);
  const completo = comprables.length > 0 && subtotales.every((s): s is Dinero => s !== null);
  return {
    lineas,
    total: completo ? Dinero.sumarTodos(subtotales) : null,
    hayNoDisponibles: lineas.some((linea) => !linea.disponible),
    retiradas,
  };
}
