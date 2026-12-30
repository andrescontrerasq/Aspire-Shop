import type { Metadata } from "next";
import { coloresDe, hrefProducto, resolverSeleccion, type Seleccion } from "@/catalogo/producto";
import type { Foto, NivelDisponibilidad, ProductoCatalogo } from "@/catalogo/tipos";

// Lo que otros leen de una ficha: la vista previa al compartirla (Open Graph) y los datos de producto
// para buscadores (schema.org). Todo sale del catálogo: lo que el ERP no mandó no se declara.

// Reducida por Next: WhatsApp no muestra imágenes pesadas y las del ERP llegan a 8 MB. El ancho y la
// calidad tienen que ser de los que `next/image` acepta por defecto.
const ANCHO_PARA_COMPARTIR = 1200;

function imagenParaCompartir(foto: Foto, alt: string) {
  const escala = Math.min(1, ANCHO_PARA_COMPARTIR / foto.ancho);
  return {
    url: `/_next/image?url=${encodeURIComponent(`/fotos/${foto.clave}`)}&w=${ANCHO_PARA_COMPARTIR}&q=75`,
    width: Math.round(foto.ancho * escala),
    height: Math.round(foto.alto * escala),
    type: "image/jpeg",
    alt,
  };
}

/** Sin precio: WhatsApp guarda la vista previa y seguiría mostrando el de ese día. */
export function metadatosDeFicha(producto: ProductoCatalogo, seleccion: Seleccion): Metadata {
  const description = producto.descripcion.slice(0, 160);
  const foto =
    resolverSeleccion(producto, seleccion).color.foto ??
    coloresDe(producto).find((color) => color.foto)?.foto;
  return {
    title: producto.nombre,
    description,
    alternates: { canonical: hrefProducto(producto.codigo, {}) },
    openGraph: {
      type: "website",
      locale: "es_PE",
      siteName: "Aspire",
      title: producto.nombre,
      description,
      // Sin foto queda el logo, como en el resto de la tienda.
      images: [foto ? imagenParaCompartir(foto, producto.nombre) : "/opengraph-image"],
    },
  };
}

const DISPONIBILIDAD: Record<NivelDisponibilidad, string> = {
  disponible: "https://schema.org/InStock",
  ultimas: "https://schema.org/LimitedAvailability",
  agotado: "https://schema.org/OutOfStock",
};

/**
 * Datos de producto para buscadores, con una variante por talla y color. Las que no tienen precio se
 * omiten, y sin ninguna no se declara nada: un producto sin oferta no les sirve.
 */
export function datosDeProducto(siteUrl: string, producto: ProductoCatalogo) {
  const absoluta = (ruta: string) => new URL(ruta, siteUrl).toString();
  const variantes = producto.skus.flatMap((sku) => {
    if (!sku.precio) return [];
    const color = sku.color.nombre;
    const talla = sku.talla.nombre;
    return {
      "@type": "Product",
      sku: sku.codigo,
      name: `${producto.nombre}, ${color}, talla ${talla}`,
      color,
      size: talla,
      ...(sku.color.foto ? { image: absoluta(`/fotos/${sku.color.foto.clave}`) } : {}),
      offers: {
        "@type": "Offer",
        url: absoluta(hrefProducto(producto.codigo, { color, talla })),
        priceCurrency: "PEN",
        price: sku.precio.aTexto(),
        availability: DISPONIBILIDAD[sku.nivel],
      },
    };
  });
  if (variantes.length === 0) return null;
  return {
    "@context": "https://schema.org",
    "@type": "ProductGroup",
    productGroupID: producto.codigo,
    name: producto.nombre,
    ...(producto.descripcion ? { description: producto.descripcion } : {}),
    ...(producto.marca ? { brand: { "@type": "Brand", name: producto.marca } } : {}),
    url: absoluta(hrefProducto(producto.codigo, {})),
    variesBy: ["https://schema.org/color", "https://schema.org/size"],
    hasVariant: variantes,
  };
}

/** JSON para poner dentro de `<script>`: ningún texto del catálogo puede cerrar la etiqueta. */
export const jsonParaScript = (datos: object): string =>
  JSON.stringify(datos).replaceAll("<", "\\u003c");
