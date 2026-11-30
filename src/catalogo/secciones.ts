import type { ProductoCatalogo } from "./tipos";

// Secciones del catálogo que no son un deporte ni un público. La etiqueta ya la calcula el armado
// del catálogo (src/catalogo/catalogo.ts): «oferta» si algún SKU trae precio anterior y «nuevo»
// si se publicó hace poco. «Oferta» gana sobre «Nuevo», así que un producto nuevo y rebajado
// aparece solo en ofertas.

export function enOferta(productos: readonly ProductoCatalogo[]): ProductoCatalogo[] {
  return productos.filter((producto) => producto.etiqueta === "oferta");
}

export function novedades(productos: readonly ProductoCatalogo[]): ProductoCatalogo[] {
  return productos.filter((producto) => producto.etiqueta === "nuevo");
}

// Productos relacionados de la ficha: primero los del mismo deporte, luego el resto, siempre para
// el mismo público (lo unisex es compatible con todos). Nunca incluye el producto que se mira.
// Es solo orden y filtro: no calcula precios ni stock.

export const MAXIMO_RELACIONADOS = 4;

function publicoCompatible(a: ProductoCatalogo, b: ProductoCatalogo): boolean {
  return a.publico === b.publico || a.publico === "unisex" || b.publico === "unisex";
}

function comparteDeporte(a: ProductoCatalogo, b: ProductoCatalogo): boolean {
  return a.deportes.some((deporte) => b.deportes.some((otro) => otro.slug === deporte.slug));
}

export function relacionados(
  productos: readonly ProductoCatalogo[],
  actual: ProductoCatalogo,
  maximo: number = MAXIMO_RELACIONADOS,
): ProductoCatalogo[] {
  const candidatos = productos.filter(
    (producto) => producto.codigo !== actual.codigo && publicoCompatible(producto, actual),
  );
  // Orden estable: el mismo deporte primero, conservando el orden del catálogo en cada grupo.
  const mismoDeporte = candidatos.filter((producto) => comparteDeporte(producto, actual));
  const otros = candidatos.filter((producto) => !comparteDeporte(producto, actual));
  return [...mismoDeporte, ...otros].slice(0, maximo);
}
