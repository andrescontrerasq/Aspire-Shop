import type { MetadataRoute } from "next";
import type { Catalogo } from "@/catalogo/catalogo";

const LISTADOS = ["/productos", "/novedades", "/ofertas", "/mujer", "/hombre", "/deportes"];
const INFORMATIVAS = [
  "/privacidad",
  "/terminos-y-condiciones",
  "/ayuda/envios",
  "/ayuda/cambios",
  "/ayuda/tallas",
  "/tiendas",
  "/libro-de-reclamaciones",
];

/**
 * Las páginas para buscadores, cada una con su dirección canónica. Un producto agotado sigue: su
 * ficha se mantiene. Sin fecha de cambio: la tienda no guarda una que sea confiable.
 */
export function construirMapa(siteUrl: string, catalogo: Catalogo): MetadataRoute.Sitemap {
  const entrada = (ruta: string, changeFrequency: "daily" | "yearly") => ({
    url: new URL(ruta, siteUrl).toString(),
    changeFrequency,
  });
  return [
    { ...entrada("/", "daily"), priority: 1 },
    ...LISTADOS.map((ruta) => entrada(ruta, "daily")),
    ...catalogo.deportes.map((d) => entrada(`/deportes/${d.slug}`, "daily")),
    ...catalogo.productos.map((p) => entrada(`/producto/${encodeURIComponent(p.codigo)}`, "daily")),
    ...INFORMATIVAS.map((ruta) => entrada(ruta, "yearly")),
  ];
}
