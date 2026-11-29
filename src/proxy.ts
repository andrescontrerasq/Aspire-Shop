import { NextResponse, type NextRequest } from "next/server";
import { crearNonce, politicaSeguridad } from "./seguridad/cabeceras";
import { tieneCodificacionValida } from "./seguridad/ruta";

// CSP con nonce por solicitud (ADR 0004). Next lee el nonce de la cabecera de la solicitud y lo
// aplica a sus propios scripts.

export function proxy(request: NextRequest) {
  // Sin esto, un % mal formado en la ruta termina en un 500 sin registro dentro de Next.
  if (!tieneCodificacionValida(new URL(request.url).pathname)) {
    return new NextResponse("Solicitud inválida", {
      status: 400,
      headers: { "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store" },
    });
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
