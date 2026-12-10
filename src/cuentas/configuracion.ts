import type { Entorno } from "@/config/entorno";
import { crearEnviadorResend, crearSimulador, type EnviadorDeCorreo } from "@/correo/enviador";

// Qué hace falta para habilitar las cuentas (ADR 0007). En producción exige secreto y Resend; fuera
// de producción acepta el simulador. Los errores nombran la variable, nunca su valor.

export type ConfigCuentas = {
  secreto: string;
  urlSitio: string;
  produccion: boolean;
  proxiesConfiables: number;
  enviador: EnviadorDeCorreo;
};

export function configurarCuentas(
  entorno: Pick<
    Entorno,
    | "NODE_ENV"
    | "SITE_URL"
    | "AUTH_SECRETO"
    | "CORREO_PROVEEDOR"
    | "RESEND_API_KEY"
    | "CORREO_REMITENTE"
    | "PROXIES_CONFIABLES"
  >,
): ConfigCuentas {
  const produccion = entorno.NODE_ENV === "production";
  const faltan: string[] = [];
  if (!entorno.AUTH_SECRETO) faltan.push("AUTH_SECRETO");

  let enviador: EnviadorDeCorreo | undefined;
  if (entorno.CORREO_PROVEEDOR === "resend") {
    if (!entorno.RESEND_API_KEY) faltan.push("RESEND_API_KEY");
    if (!entorno.CORREO_REMITENTE) faltan.push("CORREO_REMITENTE");
    if (entorno.RESEND_API_KEY && entorno.CORREO_REMITENTE) {
      enviador = crearEnviadorResend({
        apiKey: entorno.RESEND_API_KEY,
        remitente: entorno.CORREO_REMITENTE,
      });
    }
  } else if (produccion) {
    faltan.push("CORREO_PROVEEDOR=resend");
  } else {
    enviador = crearSimulador({ aConsola: entorno.NODE_ENV === "development" });
  }

  if (faltan.length > 0 || !entorno.AUTH_SECRETO || !enviador) {
    throw new Error(`Las cuentas no se pueden habilitar. Falta configurar: ${faltan.join(", ")}`);
  }
  return {
    secreto: entorno.AUTH_SECRETO,
    urlSitio: entorno.SITE_URL,
    produccion,
    proxiesConfiables: entorno.PROXIES_CONFIABLES,
    enviador,
  };
}
