import { NextResponse, type NextRequest } from "next/server";
import { crearNonce, politicaSeguridad } from "./seguridad/cabeceras";

// CSP con nonce por solicitud (ADR 0004). Next lee el nonce de la cabecera de la solicitud y lo
// aplica a sus propios scripts.

export function proxy(request: NextRequest) {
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
