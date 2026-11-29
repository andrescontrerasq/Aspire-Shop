import { z } from "zod";
import { PRODUCTOS_CATALOGO, NOMBRES_DEPORTE } from "./ejemplo";
import { tallasDe } from "./producto";
import type { Color, DeporteId, ProductoCatalogo } from "./tipos";

// Listado por deporte con filtros en la URL (regla 6: se validan). Sin precios no se ofrece
// ordenar por precio: solo lo que los datos permiten.

export const ORDENES = ["destacados", "nombre"] as const;
export type Orden = (typeof ORDENES)[number];
export const ORDEN_POR_DEFECTO: Orden = "destacados";

export type Filtros = { talla?: string; color?: string; marca?: string; orden?: Orden };
export type ClaveFiltro = "talla" | "color" | "marca";

export function esDeporte(valor: string): valor is DeporteId {
  return Object.hasOwn(NOMBRES_DEPORTE, valor);
}

export function productosDeDeporte(deporte: DeporteId): ProductoCatalogo[] {
  return PRODUCTOS_CATALOGO.filter((producto) => producto.deporte === deporte);
}

const parametro = z.string().min(1).max(40).optional().catch(undefined);
const esquemaFiltros = z.object({
  talla: parametro,
  color: parametro,
  marca: parametro,
  orden: z.enum(ORDENES).optional().catch(undefined),
});

export function leerFiltros(entrada: Record<string, unknown>): Filtros {
  const { talla, color, marca, orden } = esquemaFiltros.parse(entrada);
  return {
    ...(talla ? { talla } : {}),
    ...(color ? { color } : {}),
    ...(marca ? { marca } : {}),
    ...(orden ? { orden } : {}),
  };
}

/**
 * Talla y color deben darse juntos en un mismo SKU y un SKU agotado no cuenta: el listado no
 * ofrece lo que no se puede comprar. La marca es exacta.
 */
export function filtrarProductos(
  productos: readonly ProductoCatalogo[],
  filtros: Filtros,
): ProductoCatalogo[] {
  return productos.filter((producto) => {
    if (filtros.marca !== undefined && producto.marca !== filtros.marca) return false;
    if (filtros.talla === undefined && filtros.color === undefined) return true;
    return producto.skus.some(
      (sku) =>
        sku.nivel !== "agotado" &&
        (filtros.talla === undefined || sku.talla.nombre === filtros.talla) &&
        (filtros.color === undefined || sku.color.nombre === filtros.color),
    );
  });
}

export function ordenarProductos(
  productos: readonly ProductoCatalogo[],
  orden: Orden | undefined,
): ProductoCatalogo[] {
  const copia = [...productos];
  if (orden === "nombre") copia.sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  return copia;
}

export type OpcionesDeFiltro = { tallas: string[]; colores: Color[]; marcas: string[] };

/** Las opciones salen de los productos del deporte, sin repetir y en orden de aparición. */
export function opcionesDeFiltro(productos: readonly ProductoCatalogo[]): OpcionesDeFiltro {
  const tallas = new Set<string>();
  const colores = new Map<string, Color>();
  const marcas = new Set<string>();
  for (const producto of productos) {
    marcas.add(producto.marca);
    for (const sku of producto.skus) {
      if (!colores.has(sku.color.nombre)) colores.set(sku.color.nombre, sku.color);
    }
    // Las tallas de cada producto van en su orden: el calzado, la ropa y las pelotas no se mezclan.
    for (const color of colores.values()) {
      for (const talla of tallasDe(producto, color.nombre)) tallas.add(talla.nombre);
    }
  }
  return { tallas: [...tallas], colores: [...colores.values()], marcas: [...marcas] };
}

/** Elegir una opción nueva la aplica; volver a elegir la misma la quita. */
export function conFiltro(filtros: Filtros, clave: ClaveFiltro, valor: string): Filtros {
  const { [clave]: actual, ...resto } = filtros;
  return actual === valor ? resto : { ...resto, [clave]: valor };
}

export function hrefListado(deporte: DeporteId, filtros: Filtros): string {
  const consulta = new URLSearchParams();
  if (filtros.talla) consulta.set("talla", filtros.talla);
  if (filtros.color) consulta.set("color", filtros.color);
  if (filtros.marca) consulta.set("marca", filtros.marca);
  if (filtros.orden && filtros.orden !== ORDEN_POR_DEFECTO) consulta.set("orden", filtros.orden);
  const texto = consulta.toString();
  return texto ? `/deportes/${deporte}?${texto}` : `/deportes/${deporte}`;
}
