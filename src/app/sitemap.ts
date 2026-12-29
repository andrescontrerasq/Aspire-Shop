import type { MetadataRoute } from "next";
import { catalogoActual } from "@/catalogo/actual";
import { entorno } from "@/config/servidor";
import { construirMapa } from "@/seo/mapa";

// Se arma en cada visita: al compilar no hay base y el catálogo cambia con los eventos del ERP.
export const dynamic = "force-dynamic";

// Si no se puede leer el catálogo, responde con error: un mapa sin fichas diría que ya no existen.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return construirMapa(entorno.SITE_URL, await catalogoActual());
}
