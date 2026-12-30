import type { NextConfig } from "next";

// Cabeceras fijas para todas las rutas (ADR 0004). La CSP con nonce la pone src/proxy.ts en
// cada solicitud; HSTS, src/seguridad/cabeceras.ts (y Caddy en producción).
import { cabecerasFijas } from "./src/seguridad/cabeceras";

const nextConfig: NextConfig = {
  // Para la imagen de producción (infra/Dockerfile): copia solo lo que el servidor usa.
  output: process.env.TIENDA_STANDALONE === "1" ? "standalone" : undefined,
  poweredByHeader: false,
  reactStrictMode: true,
  // `next dev` escribiría en consola los argumentos de las acciones, con lo que la persona escribió
  // (nombre, documento). Nada de datos personales en logs.
  logging: { serverFunctions: false },
  headers() {
    return Promise.resolve([{ source: "/:path*", headers: cabecerasFijas() }]);
  },
};

export default nextConfig;
