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
