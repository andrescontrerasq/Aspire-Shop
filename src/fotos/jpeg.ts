// Comprobación de que unos bytes son un JPEG completo, por su contenido y no por su nombre ni por
// lo que diga la cabecera (spec 4.7). El ERP guarda la versión reducida de cada foto siempre como
// JPEG; cualquier otra cosa se descarta.

/** Tope técnico: la versión reducida (lado mayor de 2000 px) pesa mucho menos. */
export const MAX_BYTES_FOTO = 8 * 1024 * 1024;

export function esJpegCompleto(bytes: Uint8Array): boolean {
  const n = bytes.length;
  if (n < 4 || n > MAX_BYTES_FOTO) return false;
  const empieza = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const termina = bytes[n - 2] === 0xff && bytes[n - 1] === 0xd9;
  return empieza && termina;
}
