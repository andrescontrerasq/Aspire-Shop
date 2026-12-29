// Cabeceras de seguridad (ADR 0004). Funciones puras para poder probarlas sin servidor.

export function cabecerasFijas(): { key: string; value: string }[] {
  return [
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    // Los navegadores la ignoran en http (local). Sin `includeSubDomains`: la tienda va en la raíz del
    // dominio y obligaría a los demás nombres (el ERP, el correo). Igual que en el Caddy del ERP.
    { key: "Strict-Transport-Security", value: "max-age=31536000" },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
    },
  ];
}

export function politicaSeguridad(opciones: { nonce: string; desarrollo: boolean }): string {
  const { nonce, desarrollo } = opciones;
  return [
    "default-src 'self'",
    // En desarrollo React usa eval para mostrar errores del servidor en el navegador.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${desarrollo ? " 'unsafe-eval'" : ""}`,
    // En desarrollo Next inyecta <style> sin nonce para recargar en caliente.
    desarrollo ? "style-src 'self' 'unsafe-inline'" : `style-src 'self' 'nonce-${nonce}'`,
    // Atributos style="…" (los usa next/image). No ejecutan código.
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(desarrollo ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

export function crearNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Buffer.from(bytes).toString("base64");
}
