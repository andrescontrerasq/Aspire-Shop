import { crearLimitador } from "@/busqueda/limitador";
import { armarAviso, leerDsn, resumirError } from "./aviso";

export type Avisar = (error: unknown, lugar: string) => Promise<void>;

const MAXIMO_POR_MINUTO = 20;
const TIEMPO_MAXIMO_MS = 3_000;

/** Nunca lanza: que falle el monitoreo no puede romper una compra. Sin DSN, no hace nada. */
export function crearAvisador({
  dsn,
  entorno,
  enviar = fetch,
}: {
  dsn: string | undefined;
  entorno: string;
  enviar?: typeof fetch;
}): Avisar {
  const destino = dsn ? leerDsn(dsn) : null;
  if (!destino) return () => Promise.resolve();
  // Con la base caída fallan todas las visitas: unos pocos avisos dicen lo mismo.
  const limite = crearLimitador({
    ventanaMs: 60_000,
    maxPorClave: MAXIMO_POR_MINUTO,
    maxGlobal: MAXIMO_POR_MINUTO,
    maxClaves: 1,
  });

  return async (error, lugar) => {
    try {
      if (!limite.comprobar("avisos").permitido) return;
      const { url, cuerpo } = armarAviso({ destino, error, lugar, entorno, ahora: new Date() });
      const respuesta = await enviar(url, {
        method: "POST",
        headers: { "content-type": "application/x-sentry-envelope" },
        body: cuerpo,
        redirect: "error",
        signal: AbortSignal.timeout(TIEMPO_MAXIMO_MS),
      });
      if (!respuesta.ok) console.error(`[monitoreo] Sentry respondió ${String(respuesta.status)}`);
    } catch (falla) {
      console.error("[monitoreo] no se pudo avisar:", resumirError(falla));
    }
  };
}
