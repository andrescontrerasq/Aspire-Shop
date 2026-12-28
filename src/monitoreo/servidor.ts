import { entorno } from "@/config/servidor";
import { crearAvisador } from "./avisador";
import { resumirError } from "./aviso";

const avisar = crearAvisador({ dsn: entorno.SENTRY_DSN, entorno: entorno.NODE_ENV });

/** Error inesperado que la página ya resolvió: queda en el registro y avisa a Sentry, sin esperar. */
export function reportarError(lugar: string, error: unknown): void {
  console.error(`[${lugar}]`, resumirError(error));
  void avisar(error, lugar);
}

/** Error que Next no pudo resolver; Next ya lo escribe en el registro. */
export const avisarError = avisar;
