import { z } from "zod";
import { MAX_LINEAS, MAX_POR_LINEA, type Carrito, type LineaCarrito } from "./carrito";

// El carrito vive en una cookie HttpOnly: un script de la página no puede leerla. Es entrada
// externa (el cliente puede cambiarla), así que se valida con Zod (regla 6) y lo inválido se
// descarta sin romper la página. No guarda datos personales ni precios.

export const NOMBRE_COOKIE = "carrito";

export const OPCIONES_COOKIE = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
  maxAge: 60 * 60 * 24 * 30,
} as const;

/** Código de cupón escrito por la clienta: no es dato personal y el ERP lo valida cada vez. */
export const NOMBRE_COOKIE_CUPON = "cupon";

/** «recojo» o el ubigeo de destino elegido; no es la dirección de la clienta. */
export const NOMBRE_COOKIE_ENTREGA = "entrega";

// Un navegador descarta cookies de más de ~4 KB; se deja margen para el nombre y los atributos.
const MAX_CARACTERES_LEIDOS = 4096;
const MAX_CARACTERES_CODIFICADOS = 3800;

const linea = z.tuple([
  z.string().min(1).max(80),
  z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
]);

export function serializarCarrito(carrito: Carrito): string {
  return JSON.stringify(carrito.map(({ sku, cantidad }) => [sku, cantidad]));
}

/** True si la cookie resultante todavía cabe en un navegador. */
export function cabeEnCookie(carrito: Carrito): boolean {
  return encodeURIComponent(serializarCarrito(carrito)).length <= MAX_CARACTERES_CODIFICADOS;
}

export function leerCarrito(valor: string | undefined): Carrito {
  if (!valor || valor.length > MAX_CARACTERES_LEIDOS) return [];
  let crudo: unknown;
  try {
    crudo = JSON.parse(valor);
  } catch {
    return [];
  }
  if (!Array.isArray(crudo)) return [];

  // Map conserva el orden de aparición y fusiona los SKU repetidos.
  const lineas = new Map<string, number>();
  for (const candidata of crudo) {
    const resultado = linea.safeParse(candidata);
    if (!resultado.success) continue;
    const [sku, cantidad] = resultado.data;
    if (!lineas.has(sku) && lineas.size >= MAX_LINEAS) continue;
    lineas.set(sku, Math.min((lineas.get(sku) ?? 0) + cantidad, MAX_POR_LINEA));
  }
  return [...lineas].map(([sku, cantidad]): LineaCarrito => ({ sku, cantidad }));
}
