import type { MetadataRoute } from "next";
import { entorno } from "@/config/servidor";
import { construirRobots } from "@/seo/robots";

// En cada visita: al compilar aún no se conocen la dirección ni si la tienda está publicada.
export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  return construirRobots({ siteUrl: entorno.SITE_URL, indexable: entorno.SITE_INDEXABLE });
}
