import { NextResponse, type NextRequest } from "next/server";
import { crearLimitador } from "./busqueda/limitador";
import { ipDelVisitante } from "./busqueda/ip";
import { entorno } from "./config/servidor";
import { crearNonce, politicaSeguridad } from "./seguridad/cabeceras";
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

export function proxy(request: NextRequest) {
  // Sin esto, un % mal formado en la ruta termina en un 500 sin registro dentro de Next.
  if (!tieneCodificacionValida(new URL(request.url).pathname)) {
    return new NextResponse("Solicitud inválida", {
      status: 400,
      headers: { "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store" },
    });
  }

  const url = new URL(request.url);
  if (url.pathname === "/buscar" && url.searchParams.has("q")) {
    // Nunca se registra lo buscado: puede contener datos personales.
    const limite = limiteBusqueda.comprobar(
      ipDelVisitante(request.headers.get("x-forwarded-for"), entorno.PROXIES_CONFIABLES),
    );
    if (!limite.permitido) {
      return new NextResponse("Demasiadas búsquedas. Inténtalo de nuevo en unos segundos.", {
        status: 429,
        headers: {
          "Retry-After": String(limite.reintentarEnSegundos),
          "X-Content-Type-Options": "nosniff",
          "Cache-Control": "no-store",
        },
      });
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
