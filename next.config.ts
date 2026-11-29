import type { NextConfig } from "next";

// Cabeceras fijas para todas las rutas (ADR 0004). La CSP con nonce la pone src/proxy.ts en
// cada solicitud; HSTS, src/seguridad/cabeceras.ts (y Caddy en producción).
import { cabecerasFijas } from "./src/seguridad/cabeceras";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  headers() {
    return Promise.resolve([{ source: "/:path*", headers: cabecerasFijas() }]);
  },
};

export default nextConfig;
