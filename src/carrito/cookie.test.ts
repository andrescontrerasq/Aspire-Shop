import { describe, expect, it } from "vitest";
import { MAX_LINEAS, MAX_POR_LINEA } from "./carrito";
import {
  NOMBRE_COOKIE,
  OPCIONES_COOKIE,
  cabeEnCookie,
  leerCarrito,
  serializarCarrito,
} from "./cookie";

describe("serializar y leer", () => {
  it("ida y vuelta sin pérdida", () => {
    const carrito = [
      { sku: "EJ-ZAP-001-NEGRO-40", cantidad: 2 },
      { sku: "EJ-PEL-004-BLANCO-5", cantidad: 1 },
    ];
    expect(leerCarrito(serializarCarrito(carrito))).toEqual(carrito);
  });

  it("un carrito vacío se serializa y se lee vacío", () => {
    expect(leerCarrito(serializarCarrito([]))).toEqual([]);
  });
});

describe("leerCarrito (la cookie es entrada externa: regla 6)", () => {
  it.each([
    ["ausente", undefined],
    ["vacía", ""],
    ["JSON roto", "{no es json"],
    ["no es un arreglo", '{"sku":"A","cantidad":1}'],
    ["líneas con forma incorrecta", '[["A"],["B","x"],[1,2],null,"texto"]'],
    ["cantidad cero", '[["A",0]]'],
    ["cantidad negativa", '[["A",-2]]'],
    ["cantidad decimal", '[["A",1.5]]'],
    ["SKU vacío", '[["",1]]'],
    ["SKU demasiado largo", `[["${"x".repeat(81)}",1]]`],
  ])("cookie %s: carrito vacío, sin lanzar", (_nombre, valor) => {
    expect(leerCarrito(valor)).toEqual([]);
  });

  it("conserva las líneas válidas aunque otras estén mal", () => {
    expect(leerCarrito('[["A",2],["B",0],["C",3]]')).toEqual([
      { sku: "A", cantidad: 2 },
      { sku: "C", cantidad: 3 },
    ]);
  });

  it("fusiona SKU repetidos y respeta el máximo por línea", () => {
    expect(leerCarrito('[["A",4],["A",9]]')).toEqual([{ sku: "A", cantidad: MAX_POR_LINEA }]);
    expect(leerCarrito('[["A",99]]')).toEqual([{ sku: "A", cantidad: MAX_POR_LINEA }]);
  });

  it("no pasa de 50 líneas", () => {
    const muchas = Array.from({ length: MAX_LINEAS + 20 }, (_, i) => [`SKU-${i}`, 1]);
    expect(leerCarrito(JSON.stringify(muchas))).toHaveLength(MAX_LINEAS);
  });

  it("una cookie gigante se descarta sin procesarla", () => {
    expect(leerCarrito(`[["A",1]${' ,["B",1]'.repeat(5000)}]`)).toEqual([]);
  });

  it("no confunde claves del prototipo con SKU", () => {
    expect(leerCarrito('[["__proto__",1],["constructor",1]]')).toEqual([
      { sku: "__proto__", cantidad: 1 },
      { sku: "constructor", cantidad: 1 },
    ]);
  });
});

describe("cabeEnCookie", () => {
  it("un carrito normal cabe; uno con 50 SKU larguísimos no", () => {
    expect(cabeEnCookie([{ sku: "EJ-ZAP-001-NEGRO-40", cantidad: 2 }])).toBe(true);
    const enorme = Array.from({ length: MAX_LINEAS }, (_, i) => ({
      sku: `${"X".repeat(70)}-${i}`,
      cantidad: 1,
    }));
    expect(cabeEnCookie(enorme)).toBe(false);
  });
});

describe("opciones de la cookie (seguridad)", () => {
  it("HttpOnly, SameSite=Lax, ruta raíz y duración limitada", () => {
    expect(NOMBRE_COOKIE).toBe("carrito");
    expect(OPCIONES_COOKIE.httpOnly).toBe(true);
    expect(OPCIONES_COOKIE.sameSite).toBe("lax");
    expect(OPCIONES_COOKIE.path).toBe("/");
    expect(OPCIONES_COOKIE.maxAge).toBe(60 * 60 * 24 * 30);
  });

  it("Secure solo en producción (en desarrollo corre en http)", () => {
    expect(OPCIONES_COOKIE.secure).toBe(process.env.NODE_ENV === "production");
  });
});
