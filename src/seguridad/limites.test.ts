import { describe, expect, it } from "vitest";
import { limiteDeSolicitud } from "./limites";

describe("limiteDeSolicitud", () => {
  it("limita la búsqueda solo cuando trae q", () => {
    expect(limiteDeSolicitud("GET", "/buscar", true)).toBe("busqueda");
    expect(limiteDeSolicitud("GET", "/buscar", false)).toBeNull();
  });

  it("limita el envío del Libro de Reclamaciones (POST) y no su lectura", () => {
    expect(limiteDeSolicitud("POST", "/libro-de-reclamaciones", false)).toBe("reclamos");
    expect(limiteDeSolicitud("GET", "/libro-de-reclamaciones", false)).toBeNull();
  });

  it("no limita el resto de las rutas", () => {
    expect(limiteDeSolicitud("POST", "/carrito", false)).toBeNull();
    expect(limiteDeSolicitud("GET", "/", false)).toBeNull();
  });
});
