import type { MetadataRoute } from "next";
import { entorno } from "@/config/servidor";
import { construirRobots } from "@/seo/robots";

export default function robots(): MetadataRoute.Robots {
  return construirRobots({ siteUrl: entorno.SITE_URL, indexable: entorno.SITE_INDEXABLE });
}
