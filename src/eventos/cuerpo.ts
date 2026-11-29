export type CuerpoLeido = { ok: true; texto: string } | { ok: false; motivo: "demasiado_grande" };

/**
 * Lee el cuerpo crudo (la firma se calcula sobre estos bytes) sin pasar del límite: se mira
 * Content-Length para cortar pronto, pero lo que manda es lo realmente leído.
 */
export async function leerCuerpoLimitado(
  request: Request,
  maximoBytes: number,
): Promise<CuerpoLeido> {
  const declarado = Number(request.headers.get("content-length"));
  if (Number.isFinite(declarado) && declarado > maximoBytes) {
    return { ok: false, motivo: "demasiado_grande" };
  }
  if (!request.body) return { ok: true, texto: "" };

  const lector = request.body.getReader();
  const partes: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await lector.read();
    if (done) break;
    total += value.byteLength;
    if (total > maximoBytes) {
      await lector.cancel();
      return { ok: false, motivo: "demasiado_grande" };
    }
    partes.push(value);
  }
  return { ok: true, texto: Buffer.concat(partes).toString("utf8") };
}
