import { ipDelVisitante } from "@/busqueda/ip";
import { entorno } from "@/config/servidor";
import { CABECERA_IP } from "@/cuentas/auth";
import { rutaDeAuthPermitida } from "@/cuentas/ruta-publica";
import { cuentasDisponibles, obtenerAuth } from "@/cuentas/servidor";

// Enlaces del correo (verificar correo y restablecer contraseña). El resto de operaciones de
// cuentas va por acciones del servidor (ADR 0007), así que aquí todo lo demás da 404.

const PREFIJO = "/api/auth";
const SIN_CACHE = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };

async function manejar(request: Request): Promise<Response> {
  const ruta = new URL(request.url).pathname.slice(PREFIJO.length);
  if (!rutaDeAuthPermitida(request.method, ruta)) {
    return new Response("No encontrado", { status: 404, headers: SIN_CACHE });
  }
  if (!cuentasDisponibles()) {
    return new Response("Las cuentas no están disponibles por ahora.", {
      status: 503,
      headers: SIN_CACHE,
    });
  }
  // La IP se calcula con nuestros proxies de confianza y pisa lo que mande el visitante.
  const cabeceras = new Headers(request.headers);
  cabeceras.set(
    CABECERA_IP,
    ipDelVisitante(request.headers.get("x-forwarded-for"), entorno.PROXIES_CONFIABLES),
  );
  // Solo se admite GET (ver `rutaDeAuthPermitida`), así que no hay cuerpo que copiar. Se arma desde
  // la URL: dentro de Next, `new Request(request, …)` no acepta un Request como primer argumento.
  return obtenerAuth().handler(new Request(request.url, { method: "GET", headers: cabeceras }));
}

export { manejar as GET, manejar as POST };
