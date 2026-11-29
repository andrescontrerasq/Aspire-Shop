import { describe, expect, it } from "vitest";
import { cabecerasFijas, crearNonce, politicaSeguridad } from "./cabeceras";

function directiva(csp: string, nombre: string): string {
  return csp.split("; ").find((d) => d.startsWith(`${nombre} `) || d === nombre) ?? "";
}

describe("cabecerasFijas", () => {
  const cabeceras = Object.fromEntries(cabecerasFijas().map((c) => [c.key, c.value]));

  it("impide embeber la tienda en marcos ajenos", () => {
    expect(cabeceras["X-Frame-Options"]).toBe("DENY");
  });

  it("impide adivinar tipos de contenido", () => {
    expect(cabeceras["X-Content-Type-Options"]).toBe("nosniff");
  });

  it("no filtra la URL completa a otros sitios", () => {
    expect(cabeceras["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
  });

  it("exige HTTPS por dos años, subdominios incluidos", () => {
    expect(cabeceras["Strict-Transport-Security"]).toBe("max-age=63072000; includeSubDomains");
  });

  it("niega cámara, micrófono y ubicación", () => {
    const permisos = cabeceras["Permissions-Policy"] ?? "";
    expect(permisos).toContain("camera=()");
    expect(permisos).toContain("microphone=()");
    expect(permisos).toContain("geolocation=()");
  });
});

describe("politicaSeguridad", () => {
  const produccion = politicaSeguridad({ nonce: "abc123", desarrollo: false });
  const desarrollo = politicaSeguridad({ nonce: "abc123", desarrollo: true });

  it("solo ejecuta scripts propios con el nonce de la solicitud", () => {
    const scripts = directiva(produccion, "script-src");
    expect(scripts).toContain("'nonce-abc123'");
    expect(scripts).toContain("'strict-dynamic'");
    expect(scripts).not.toContain("'unsafe-inline'");
    expect(scripts).not.toContain("'unsafe-eval'");
  });

  it("en producción los estilos también exigen nonce", () => {
    expect(directiva(produccion, "style-src")).toBe("style-src 'self' 'nonce-abc123'");
  });

  it("bloquea objetos, marcos ajenos y cambios de base", () => {
    expect(directiva(produccion, "object-src")).toBe("object-src 'none'");
    expect(directiva(produccion, "frame-ancestors")).toBe("frame-ancestors 'none'");
    expect(directiva(produccion, "base-uri")).toBe("base-uri 'self'");
    expect(directiva(produccion, "form-action")).toBe("form-action 'self'");
  });

  it("las fuentes se sirven desde el propio dominio", () => {
    expect(directiva(produccion, "font-src")).toBe("font-src 'self'");
  });

  it("en producción fuerza HTTPS en los recursos", () => {
    expect(produccion).toContain("upgrade-insecure-requests");
    expect(desarrollo).not.toContain("upgrade-insecure-requests");
  });

  it("en desarrollo permite eval solo para los errores de React", () => {
    expect(directiva(desarrollo, "script-src")).toContain("'unsafe-eval'");
  });
});

describe("crearNonce", () => {
  it("es distinto en cada solicitud y tiene al menos 128 bits", () => {
    const a = crearNonce();
    const b = crearNonce();
    expect(a).not.toBe(b);
    expect(Buffer.from(a, "base64").length).toBeGreaterThanOrEqual(16);
  });
});
