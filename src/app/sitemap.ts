import type { MetadataRoute } from "next";
import { entorno } from "@/config/servidor";

// Portada, listados y páginas legales. Las fichas y los deportes se agregan con el catálogo (W2).
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: new URL("/", entorno.SITE_URL).toString(), changeFrequency: "daily", priority: 1 },
    ...["/productos", "/novedades", "/ofertas", "/mujer", "/hombre", "/deportes"].map((ruta) => ({
      url: new URL(ruta, entorno.SITE_URL).toString(),
      changeFrequency: "daily" as const,
    })),
    ...[
      "/privacidad",
      "/terminos-y-condiciones",
      "/ayuda/envios",
      "/ayuda/cambios",
      "/ayuda/tallas",
      "/tiendas",
    ].map((ruta) => ({
      url: new URL(ruta, entorno.SITE_URL).toString(),
      changeFrequency: "yearly" as const,
    })),
    {
      url: new URL("/libro-de-reclamaciones", entorno.SITE_URL).toString(),
      changeFrequency: "yearly",
    },
  ];
}
