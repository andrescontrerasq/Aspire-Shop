import type { MetadataRoute } from "next";
import { entorno } from "@/config/servidor";

// Por ahora solo la portada. Las categorías y fichas se agregan con el catálogo (W2).
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: new URL("/", entorno.SITE_URL).toString(), changeFrequency: "daily", priority: 1 },
  ];
}
