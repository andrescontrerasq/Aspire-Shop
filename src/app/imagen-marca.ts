import { readFile } from "node:fs/promises";
import path from "node:path";

// Imágenes de marca para el favicon y la tarjeta al compartir. Provisionales: salen del PNG oficial
// (public/marca) hasta que exista el logo en SVG. No se inventa ningún diseño: solo el isotipo o
// el logo en blanco sobre el azul de la marca.

export const AZUL_MARCA = "#000970";

export async function pngComoDatos(archivo: string): Promise<string> {
  const bytes = await readFile(path.join(process.cwd(), "public", "marca", archivo));
  return `data:image/png;base64,${bytes.toString("base64")}`;
}
