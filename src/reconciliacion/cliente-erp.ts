import {
  paginaInstantanea,
  respuestaReconciliacion,
  solicitudReconciliacion,
} from "../../contratos/esquemas";
import type { z } from "zod";

// Cliente de la API del ERP para la reconciliación (spec tienda.md, secciones 5.1, 8 y 8.1). Toda
// respuesta se valida con el contrato. Los errores nunca llevan el token, la URL ni el cuerpo.

export type PaginaInstantanea = z.infer<typeof paginaInstantanea>;
export type InformeReconciliacion = z.infer<typeof solicitudReconciliacion>;
export type RespuestaInforme = z.infer<typeof respuestaReconciliacion>;

export class ErrorErp extends Error {
  override readonly name = "ErrorErp";
  constructor(
    mensaje: string,
    /** Estado HTTP, o null si no hubo respuesta. */
    readonly estado: number | null,
    /** Si vale la pena volver a intentar (red, 5xx o 429). */
    readonly reintentable: boolean,
  ) {
    super(mensaje);
  }
}

export type OpcionesCliente = {
  url: string;
  token: string;
  fetch?: typeof fetch;
  esperar?: (ms: number) => Promise<void>;
  timeoutMs?: number;
  /** Intentos por solicitud ante errores de red, 5xx o 429. */
  intentos?: number;
  /** Página pedida al ERP (máximo 500). */
  limite?: number;
};

export type ClienteErp = {
  pagina: (cursor: string | null) => Promise<PaginaInstantanea>;
  informar: (informe: InformeReconciliacion) => Promise<RespuestaInforme>;
};

const ESPERA_ENTRE_INTENTOS_MS = [2_000, 10_000, 30_000];
const ESPERA_MAXIMA_429_MS = 60_000;

const dormir = (ms: number) => new Promise<void>((listo) => setTimeout(listo, ms));

export function crearClienteErp(opciones: OpcionesCliente): ClienteErp {
  const base = opciones.url.replace(/\/+$/, "");
  const hacerFetch = opciones.fetch ?? fetch;
  const esperar = opciones.esperar ?? dormir;
  const timeoutMs = opciones.timeoutMs ?? 30_000;
  const intentos = opciones.intentos ?? 4;
  const limite = opciones.limite ?? 500;

  async function solicitar(ruta: string, init: RequestInit): Promise<unknown> {
    for (let intento = 1; ; intento++) {
      let respuesta: Response;
      try {
        respuesta = await hacerFetch(`${base}${ruta}`, {
          ...init,
          redirect: "error",
          signal: AbortSignal.timeout(timeoutMs),
          headers: {
            ...init.headers,
            accept: "application/json",
            authorization: `Bearer ${opciones.token}`,
          },
        });
      } catch {
        if (intento >= intentos) throw new ErrorErp("El ERP no respondió.", null, true);
        await esperar(ESPERA_ENTRE_INTENTOS_MS[intento - 1] ?? 30_000);
        continue;
      }

      if (respuesta.ok) {
        try {
          return await respuesta.json();
        } catch {
          throw new ErrorErp("La respuesta del ERP no es JSON.", respuesta.status, false);
        }
      }

      await respuesta.body?.cancel();
      const reintentable = respuesta.status === 429 || respuesta.status >= 500;
      if (!reintentable || intento >= intentos) {
        throw new ErrorErp(`El ERP respondió ${respuesta.status}.`, respuesta.status, reintentable);
      }
      const pedido = Number(respuesta.headers.get("retry-after"));
      const espera =
        respuesta.status === 429 && Number.isFinite(pedido) && pedido > 0
          ? Math.min(pedido * 1000, ESPERA_MAXIMA_429_MS)
          : (ESPERA_ENTRE_INTENTOS_MS[intento - 1] ?? 30_000);
      await esperar(espera);
    }
  }

  return {
    async pagina(cursor) {
      const consulta = new URLSearchParams({ limite: String(limite) });
      if (cursor !== null) consulta.set("cursor", cursor);
      const cuerpo = await solicitar(`/v1/catalogo/instantanea?${consulta}`, { method: "GET" });
      const pagina = paginaInstantanea.safeParse(cuerpo);
      if (!pagina.success) {
        throw new ErrorErp("La instantánea del ERP no cumple el contrato.", 200, false);
      }
      return pagina.data;
    },

    async informar(informe) {
      const cuerpo = await solicitar("/v1/reconciliacion", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(solicitudReconciliacion.parse(informe)),
      });
      const respuesta = respuestaReconciliacion.safeParse(cuerpo);
      if (!respuesta.success) {
        throw new ErrorErp("La respuesta del informe no cumple el contrato.", 200, false);
      }
      return respuesta.data;
    },
  };
}
