/**
 * Una ruta con % mal formado (p. ej. `%E0%A4%A`) hace que Next responda 500 sin registrar nada.
 * Es una solicitud inválida, no un fallo del servidor: el proxy la corta con 400.
 */
export function tieneCodificacionValida(pathname: string): boolean {
  try {
    decodeURIComponent(pathname);
    return true;
  } catch {
    return false;
  }
}
