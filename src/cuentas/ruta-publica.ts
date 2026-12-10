// Qué rutas de Better Auth se exponen en `/api/auth/*`. La tienda usa acciones del servidor para
// registrar, ingresar, salir y recuperar; la ruta pública solo hace falta para los dos enlaces que
// llegan por correo. Todo lo demás da 404 (menos superficie de ataque; ADR 0007).

export function rutaDeAuthPermitida(metodo: string, rutaDeAuth: string): boolean {
  if (metodo !== "GET") return false;
  if (rutaDeAuth === "/verify-email") return true;
  return /^\/reset-password\/[A-Za-z0-9_-]+$/.test(rutaDeAuth);
}
