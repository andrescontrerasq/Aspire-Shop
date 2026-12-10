import { describe, expect, it } from "vitest";
import { leerEntorno } from "@/config/entorno";
import { configurarCuentas } from "./configuracion";

const SECRETO = "s".repeat(40);
const base = {
  DATABASE_URL: "postgres://u:p@localhost:5433/db",
  SITE_URL: "https://tienda.example.pe",
};

describe("configurarCuentas", () => {
  it("en desarrollo acepta el simulador con un secreto", () => {
    const e = leerEntorno({ ...base, NODE_ENV: "development", AUTH_SECRETO: SECRETO });
    expect(configurarCuentas(e).produccion).toBe(false);
  });

  it("sin secreto no se habilitan, y el error nombra la variable pero no el valor", () => {
    const e = leerEntorno({ ...base, NODE_ENV: "development" });
    expect(() => configurarCuentas(e)).toThrow(/AUTH_SECRETO/);
  });

  it("en producción rechaza el simulador", () => {
    const e = leerEntorno({ ...base, NODE_ENV: "production", AUTH_SECRETO: SECRETO });
    expect(() => configurarCuentas(e)).toThrow(/CORREO_PROVEEDOR=resend/);
  });

  it("con Resend exige la clave y el remitente", () => {
    const e = leerEntorno({
      ...base,
      NODE_ENV: "production",
      AUTH_SECRETO: SECRETO,
      CORREO_PROVEEDOR: "resend",
    });
    expect(() => configurarCuentas(e)).toThrow(/RESEND_API_KEY, CORREO_REMITENTE/);
  });

  it("en producción con todo configurado queda habilitada", () => {
    const e = leerEntorno({
      ...base,
      NODE_ENV: "production",
      AUTH_SECRETO: SECRETO,
      CORREO_PROVEEDOR: "resend",
      RESEND_API_KEY: "re_clave_de_prueba",
      CORREO_REMITENTE: "Aspire <no-responder@notificaciones.example.pe>",
    });
    const c = configurarCuentas(e);
    expect(c.produccion).toBe(true);
    expect(c.urlSitio).toBe("https://tienda.example.pe");
  });

  it("un secreto de menos de 32 caracteres es inválido", () => {
    expect(() => leerEntorno({ ...base, AUTH_SECRETO: "corto" })).toThrow(/AUTH_SECRETO/);
  });
});
