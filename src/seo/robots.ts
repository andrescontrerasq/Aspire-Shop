import type { MetadataRoute } from "next";

// Fuera de producción se bloquea todo: un entorno de prueba indexado compite con la tienda real.
// En producción se ocultan las páginas privadas o sin valor para buscadores.

// /buscar: los resultados de una búsqueda no son páginas para indexar.
const PRIVADAS = [
  "/carrito",
  "/favoritos",
  "/cuenta",
  "/checkout",
  "/buscar",
  "/libro-de-reclamaciones/constancia",
  "/api/",
];

export function construirRobots(opciones: {
  siteUrl: string;
  indexable: boolean;
}): MetadataRoute.Robots {
  if (!opciones.indexable) {
    return { rules: [{ userAgent: "*", disallow: "/" }] };
  }
  const base = opciones.siteUrl.replace(/\/+$/, "");
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: PRIVADAS }],
    sitemap: `${base}/sitemap.xml`,
  };
}
