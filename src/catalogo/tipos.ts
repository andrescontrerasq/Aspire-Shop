import type { Dinero } from "@/dinero/dinero";

// Vista del catálogo para las páginas de la tienda. Se arma desde la copia local que llega por
// eventos del ERP (src/catalogo/repositorio.ts); NO es el contrato. Nunca trae cantidades, costos
// ni márgenes (spec 4.6 y regla de oro 4).

export type NivelDisponibilidad = "disponible" | "ultimas" | "agotado";

/** Texto de la URL de un deporte (`/deportes/<slug>`), sacado de su nombre en el ERP. */
export type DeporteSlug = string;

export type Deporte = { slug: DeporteSlug; nombre: string };

/** A quién va dirigido el producto (evento `producto`, campo `publico`). */
export type Publico = "hombre" | "mujer" | "nino" | "nina" | "unisex";

/** Foto principal ya descargada: la `clave` es el nombre del archivo en `/fotos/<clave>`. */
export type Foto = { clave: string; ancho: number; alto: number };

export type Color = { nombre: string; hex: string; foto?: Foto | null };
export type Talla = { nombre: string; orden: number };

export type Sku = {
  /** Id del SKU en el ERP: es el que se manda en la API. */
  id: string;
  codigo: string;
  talla: Talla;
  color: Color;
  /** Precio con IGV desde 1 unidad. Solo lo pone el ERP; sin él se muestra «Precio por confirmar». */
  precio: Dinero | null;
  /** Precio anterior que el ERP garantiza mayor y realmente cobrado (INDECOPI); si no, null. */
  precioAnterior: Dinero | null;
  nivel: NivelDisponibilidad;
};

export type ProductoCatalogo = {
  codigo: string;
  nombre: string;
  descripcion: string;
  marca: string | null;
  deportes: readonly Deporte[];
  publico: Publico;
  /** «Nuevo» se calcula con la fecha de publicación que manda el ERP; «Oferta» con el precio anterior. */
  etiqueta: "nuevo" | "oferta" | null;
  skus: readonly Sku[];
};
