import type { Dinero } from "@/dinero/dinero";
import { coloresDe, precioDesde, textoColores } from "./producto";
import type { Foto, ProductoCatalogo } from "./tipos";

// Datos que muestra la tarjeta de un producto (portada, listado y búsqueda).

export type ProductoDestacado = {
  codigo: string;
  nombre: string;
  detalle: string;
  precio: Dinero | null;
  /** Precio anterior (tachado) del mismo SKU que da el precio desde; solo si el ERP lo garantiza. */
  precioAnterior: Dinero | null;
  etiqueta: "nuevo" | "oferta" | null;
  /** Foto principal del primer color que la tenga; sin foto se muestra el marcador. */
  foto: Foto | null;
};

/** El precio anterior solo se muestra junto al SKU que da el «desde»: nunca se mezclan SKUs. */
function precioAnteriorDesde(producto: ProductoCatalogo, desde: Dinero | null): Dinero | null {
  if (!desde) return null;
  return producto.skus.find((sku) => sku.precio?.esIgual(desde))?.precioAnterior ?? null;
}

export function aTarjeta(producto: ProductoCatalogo): ProductoDestacado {
  const precio = precioDesde(producto);
  const deporte = producto.deportes[0]?.nombre;
  const colores = textoColores(coloresDe(producto).length);
  return {
    codigo: producto.codigo,
    nombre: producto.nombre,
    detalle: deporte ? `${deporte} · ${colores}` : colores,
    precio,
    precioAnterior: precioAnteriorDesde(producto, precio),
    etiqueta: producto.etiqueta,
    foto: coloresDe(producto).find((c) => c.foto)?.foto ?? null,
  };
}
