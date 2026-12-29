import { z } from "zod";

// Favoritos: códigos de producto, del más reciente al más antiguo. La cookie es entrada externa: se
// valida y lo inválido se descarta (regla 6). No guarda datos personales ni precios.

export const NOMBRE_COOKIE_FAVORITOS = "favoritos";
export const MAX_FAVORITOS = 50;

export const OPCIONES_COOKIE_FAVORITOS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
  maxAge: 60 * 60 * 24 * 180,
} as const;

// Un navegador descarta cookies de más de ~4 KB; se deja margen para el nombre y los atributos.
const MAX_CARACTERES_LEIDOS = 4096;
const MAX_CARACTERES_CODIFICADOS = 3800;

export const codigoFavorito = z.string().min(1).max(80);

export const limpiarFavoritos = (codigos: readonly unknown[]): string[] =>
  [...new Set(codigos.flatMap((c) => codigoFavorito.safeParse(c).data ?? []))].slice(
    0,
    MAX_FAVORITOS,
  );

export function leerFavoritos(valor: string | undefined): string[] {
  if (!valor || valor.length > MAX_CARACTERES_LEIDOS) return [];
  try {
    const crudo: unknown = JSON.parse(valor);
    return Array.isArray(crudo) ? limpiarFavoritos(crudo) : [];
  } catch {
    return [];
  }
}

const cabe = (favoritos: readonly string[]) =>
  favoritos.length <= MAX_FAVORITOS &&
  encodeURIComponent(JSON.stringify(favoritos)).length <= MAX_CARACTERES_CODIFICADOS;

/**
 * La lista con el producto primero, o nulo si no cabe otro. Guardar dos veces no lo mueve. Si está
 * llena, salen los retirados del catálogo: no se ven, así que nadie podría quitarlos.
 */
export function agregarFavorito(
  favoritos: readonly string[],
  codigo: string,
  enVenta: (codigo: string) => boolean,
): string[] | null {
  if (favoritos.includes(codigo)) return [...favoritos];
  const nueva = [codigo, ...favoritos];
  if (cabe(nueva)) return nueva;
  const sinRetirados = [codigo, ...favoritos.filter(enVenta)];
  return cabe(sinRetirados) ? sinRetirados : null;
}
