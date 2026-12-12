import { MAX_BYTES_FOTO } from "./jpeg";

// Descarga de una foto desde `GET /v1/fotos/{id}` del ERP (spec tienda.md 4.7 y catalogo.md 13.7).
// La respuesta es una entrada externa: se limita su tamaño y su tipo, no se siguen redirecciones y
// los errores nunca llevan el token, la URL ni el cuerpo.

export type OpcionesDescarga = {
  url: string;
  token: string;
  fetch?: typeof fetch;
  esperar?: (ms: number) => Promise<void>;
  timeoutMs?: number;
  /** Intentos ante errores de red, 5xx o 429. */
  intentos?: number;
  maxBytes?: number;
};

export type ResultadoDescarga =
  { ok: true; bytes: Uint8Array } | { ok: false; motivo: "no_encontrada" | "error" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ESPERAS_MS = [2_000, 10_000, 30_000];
const ESPERA_MAXIMA_429_MS = 60_000;
const dormir = (ms: number) => new Promise<void>((listo) => setTimeout(listo, ms));

async function leerLimitado(respuesta: Response, maxBytes: number): Promise<Uint8Array | null> {
  const anunciado = Number(respuesta.headers.get("content-length"));
  if (Number.isFinite(anunciado) && anunciado > maxBytes) {
    await respuesta.body?.cancel();
    return null;
  }
  if (!respuesta.body) return null;
  const lector = respuesta.body.getReader();
  const partes: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await lector.read();
    if (done) break;
    total += value.length;
    if (total > maxBytes) {
      await lector.cancel();
      return null;
    }
    partes.push(value);
  }
  const bytes = new Uint8Array(total);
  let desde = 0;
  for (const parte of partes) {
    bytes.set(parte, desde);
    desde += parte.length;
  }
  return bytes;
}

export async function descargarFoto(
  opciones: OpcionesDescarga,
  fotoId: string,
): Promise<ResultadoDescarga> {
  if (!UUID.test(fotoId)) return { ok: false, motivo: "error" };
  const base = opciones.url.replace(/\/+$/, "");
  const hacerFetch = opciones.fetch ?? fetch;
  const esperar = opciones.esperar ?? dormir;
  const intentos = opciones.intentos ?? 4;
  const maxBytes = opciones.maxBytes ?? MAX_BYTES_FOTO;

  for (let intento = 1; ; intento++) {
    let respuesta: Response;
    try {
      respuesta = await hacerFetch(`${base}/v1/fotos/${fotoId.toLowerCase()}`, {
        method: "GET",
        redirect: "error",
        signal: AbortSignal.timeout(opciones.timeoutMs ?? 30_000),
        headers: { accept: "image/jpeg", authorization: `Bearer ${opciones.token}` },
      });
    } catch {
      if (intento >= intentos) return { ok: false, motivo: "error" };
      await esperar(ESPERAS_MS[intento - 1] ?? 30_000);
      continue;
    }

    if (respuesta.status === 404) {
      await respuesta.body?.cancel();
      return { ok: false, motivo: "no_encontrada" };
    }
    if (respuesta.ok) {
      if (!(respuesta.headers.get("content-type") ?? "").toLowerCase().startsWith("image/jpeg")) {
        await respuesta.body?.cancel();
        return { ok: false, motivo: "error" };
      }
      try {
        const bytes = await leerLimitado(respuesta, maxBytes);
        return bytes ? { ok: true, bytes } : { ok: false, motivo: "error" };
      } catch {
        return { ok: false, motivo: "error" };
      }
    }

    await respuesta.body?.cancel();
    const reintentable = respuesta.status === 429 || respuesta.status >= 500;
    if (!reintentable || intento >= intentos) return { ok: false, motivo: "error" };
    const pedido = Number(respuesta.headers.get("retry-after"));
    await esperar(
      respuesta.status === 429 && Number.isFinite(pedido) && pedido > 0
        ? Math.min(pedido * 1000, ESPERA_MAXIMA_429_MS)
        : (ESPERAS_MS[intento - 1] ?? 30_000),
    );
  }
}
