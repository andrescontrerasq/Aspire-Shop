import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// El pie y el banner leen el entorno del servidor: se sustituye por datos de prueba.
const entornoDePrueba = vi.hoisted(() => ({ valor: {} }));
vi.mock("@/config/servidor", () => ({
  get entorno() {
    return entornoDePrueba.valor;
  },
}));

import { BannerWhatsApp } from "./BannerWhatsApp";
import { PiePagina } from "./PiePagina";

const empresa = {
  EMPRESA_RAZON_SOCIAL: "Aspire Deportes S.A.C.",
  EMPRESA_RUC: "20100070970",
  EMPRESA_DOMICILIO: "Av. Ejemplo 123, Lima",
  EMPRESA_CORREO: "contacto@ejemplo.pe",
};
const pie = () => renderToStaticMarkup(createElement(PiePagina));
const banner = () => renderToStaticMarkup(createElement(BannerWhatsApp));

describe("pie de página", () => {
  beforeEach(() => {
    entornoDePrueba.valor = {};
  });

  it("sin datos no inventa nada: ni contacto ni datos de la empresa", () => {
    const html = pie();
    expect(html).not.toContain("Contacto");
    expect(html).not.toContain("RUC");
    expect(html).not.toContain("wa.me");
    expect(html).toContain("Libro de Reclamaciones");
  });

  it("con los datos de la empresa completos los muestra", () => {
    entornoDePrueba.valor = empresa;
    const html = pie();
    expect(html).toContain("Aspire Deportes S.A.C. · RUC 20100070970");
    expect(html).toContain("Av. Ejemplo 123, Lima");
    expect(html).toContain('href="mailto:contacto@ejemplo.pe"');
  });

  it("con datos de la empresa incompletos no muestra ninguno", () => {
    entornoDePrueba.valor = { EMPRESA_RUC: "20100070970" };
    expect(pie()).not.toContain("20100070970");
  });

  it("muestra WhatsApp y las redes válidas, abiertas con noopener", () => {
    entornoDePrueba.valor = {
      WHATSAPP_NUMERO: "999888777",
      INSTAGRAM_URL: "https://instagram.com/aspire",
      FACEBOOK_URL: "https://otra-red.com/aspire",
    };
    const html = pie();
    expect(html).toContain('href="https://wa.me/51999888777?text=');
    expect(html).toContain('href="https://instagram.com/aspire"');
    expect(html).not.toContain("otra-red.com");
    expect(html).toContain('rel="noopener noreferrer"');
  });
});

describe("banner de WhatsApp", () => {
  it("sin número queda como marcador, sin enlace", () => {
    entornoDePrueba.valor = {};
    const html = banner();
    expect(html).toContain("WhatsApp [número por definir]");
    expect(html).not.toContain("wa.me");
  });

  it("con número abre WhatsApp con el mensaje codificado", () => {
    entornoDePrueba.valor = { WHATSAPP_NUMERO: "+51 999 888 777" };
    const html = banner();
    expect(html).toContain("https://wa.me/51999888777?text=Hola%2C%20tengo%20una%20duda");
    expect(html).not.toContain("[número por definir]");
  });
});
