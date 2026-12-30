import { describe, expect, it } from "vitest";
import { construirRobots } from "./robots";

describe("construirRobots", () => {
  it("en producción permite indexar y publica el sitemap", () => {
    const robots = construirRobots({ siteUrl: "https://tienda.example.pe", indexable: true });
    expect(robots.rules).toEqual([
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/carrito",
          "/favoritos",
          "/cuenta",
          "/checkout",
          "/buscar",
          "/libro-de-reclamaciones/constancia",
          "/api/",
        ],
      },
    ]);
    expect(robots.sitemap).toBe("https://tienda.example.pe/sitemap.xml");
  });

  it("fuera de producción bloquea todo para no indexar entornos de prueba", () => {
    const robots = construirRobots({ siteUrl: "http://localhost:3000", indexable: false });
    expect(robots.rules).toEqual([{ userAgent: "*", disallow: "/" }]);
    expect(robots.sitemap).toBeUndefined();
  });

  it("no duplica la barra si SITE_URL termina en /", () => {
    const robots = construirRobots({ siteUrl: "https://tienda.example.pe/", indexable: true });
    expect(robots.sitemap).toBe("https://tienda.example.pe/sitemap.xml");
  });
});
