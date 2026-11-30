import { describe, expect, it } from "vitest";
import { contactoDeLaTienda, enlaceWhatsApp, normalizarCelular, urlDeRed } from "./contacto";

describe("normalizarCelular", () => {
  it("acepta 9 dígitos, con prefijo 51 y con separadores", () => {
    expect(normalizarCelular("999 888 777")).toBe("51999888777");
    expect(normalizarCelular("+51 999-888-777")).toBe("51999888777");
    expect(normalizarCelular("51999888777")).toBe("51999888777");
  });

  it("rechaza lo que no es un celular peruano", () => {
    for (const malo of ["", "12345", "899888777", "999888", "5199988877799", "abc999888777"]) {
      expect(normalizarCelular(malo), malo).toBeNull();
    }
  });
});

describe("urlDeRed", () => {
  it("solo https y solo el dominio de la red", () => {
    expect(urlDeRed("https://www.instagram.com/aspire", "instagram.com")).toBe(
      "https://www.instagram.com/aspire",
    );
    expect(urlDeRed("http://instagram.com/aspire", "instagram.com")).toBeNull();
    expect(urlDeRed("https://instagram.com.malo.pe/x", "instagram.com")).toBeNull();
    expect(urlDeRed("https://noinstagram.com/x", "instagram.com")).toBeNull();
    expect(urlDeRed("javascript:alert(1)", "instagram.com")).toBeNull();
    expect(urlDeRed("no es una url", "instagram.com")).toBeNull();
  });
});

describe("contactoDeLaTienda", () => {
  it("sin variables no hay nada que mostrar", () => {
    expect(contactoDeLaTienda({})).toEqual({ whatsapp: null, redes: [] });
  });

  it("toma lo válido, en el orden Instagram, Facebook, TikTok, y descarta lo inválido", () => {
    const contacto = contactoDeLaTienda({
      WHATSAPP_NUMERO: "999888777",
      TIKTOK_URL: "https://www.tiktok.com/@aspire",
      INSTAGRAM_URL: "https://instagram.com/aspire",
      FACEBOOK_URL: "https://otra-red.com/aspire",
    });
    expect(contacto.whatsapp).toBe("51999888777");
    expect(contacto.redes.map((r) => r.nombre)).toEqual(["Instagram", "TikTok"]);
  });
});

describe("enlaceWhatsApp", () => {
  it("codifica el mensaje", () => {
    expect(enlaceWhatsApp("51999888777", "Hola, ¿hay talla 42? & más")).toBe(
      "https://wa.me/51999888777?text=Hola%2C%20%C2%BFhay%20talla%2042%3F%20%26%20m%C3%A1s",
    );
  });
});
