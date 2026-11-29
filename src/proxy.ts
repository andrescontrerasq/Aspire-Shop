import { NextResponse, type NextRequest } from "next/server";
import { crearLimitador } from "./busqueda/limitador";
import { ipDelVisitante } from "./busqueda/ip";
import { entorno } from "./config/servidor";
import { crearNonce, politicaSeguridad } from "./seguridad/cabeceras";
import { limiteDeSolicitud } from "./seguridad/limites";
import { tieneCodificacionValida } from "./seguridad/ruta";

// CSP con nonce por solicitud (ADR 0004). Next lee el nonce de la cabecera de la solicitud y lo
// aplica a sus propios scripts.

// Límite de búsquedas por IP y entre todos (ADR 0004). Los contadores viven en memoria de este proceso.
const limiteBusqueda = crearLimitador({
  ventanaMs: 60_000,
  maxPorClave: entorno.BUSQUEDA_LIMITE_POR_MINUTO,
  maxGlobal: entorno.BUSQUEDA_LIMITE_GLOBAL_POR_MINUTO,
  maxClaves: 10_000,
});

// Envíos del Libro de Reclamaciones por IP y en total: evita que lo llenen de reclamos falsos.
const limiteReclamos = crearLimitador({
  ventanaMs: 60_000,
  maxPorClave: entorno.RECLAMOS_LIMITE_POR_MINUTO,
  maxGlobal: entorno.RECLAMOS_LIMITE_GLOBAL_POR_MINUTO,
  maxClaves: 10_000,
});

export function proxy(request: NextRequest) {
  // Sin esto, un % mal formado en la ruta termina en un 500 sin registro dentro de Next.
  if (!tieneCodificacionValida(new URL(request.url).pathname)) {
    return new NextResponse("Solicitud inválida", {
      status: 400,
      headers: { "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store" },
    });
  }

  const url = new URL(request.url);
  const tipoLimite = limiteDeSolicitud(request.method, url.pathname, url.searchParams.has("q"));
  if (tipoLimite) {
    // Nunca se registra lo buscado ni lo escrito en un reclamo: pueden ser datos personales.
    const limite = (tipoLimite === "busqueda" ? limiteBusqueda : limiteReclamos).comprobar(
      ipDelVisitante(request.headers.get("x-forwarded-for"), entorno.PROXIES_CONFIABLES),
    );
    if (!limite.permitido) {
      return new NextResponse(
        tipoLimite === "busqueda"
          ? "Demasiadas búsquedas. Inténtalo de nuevo en unos segundos."
          : "Demasiados envíos. Inténtalo de nuevo en unos minutos.",
        {
          status: 429,
          headers: {
            "Retry-After": String(limite.reintentarEnSegundos),
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "no-store",
          },
        },
      );
    }
  }

  const nonce = crearNonce();
  const csp = politicaSeguridad({ nonce, desarrollo: process.env.NODE_ENV === "development" });

  const cabecerasSolicitud = new Headers(request.headers);
  cabecerasSolicitud.set("x-nonce", nonce);
  cabecerasSolicitud.set("Content-Security-Policy", csp);

  const respuesta = NextResponse.next({ request: { headers: cabecerasSolicitud } });
  respuesta.headers.set("Content-Security-Policy", csp);
  return respuesta;
}

export const config = {
  matcher: [
    {
      source: "/((?!_next/static|_next/image|marca/|favicon.ico|icon.png|apple-icon.png).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
