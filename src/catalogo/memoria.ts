// Guarda en memoria el resultado de una lectura cara (ADR 0009). Se renueva cuando sube la versión o
// al vencer. Si la base falla o tarda, se sigue mostrando la última copia buena.

export type Memoria<T> = { obtener(): Promise<T> };

export function crearMemoria<T>({
  leer,
  versionActual,
  vigenciaMs,
  esperaMs,
  reintentoMs,
  alFallar,
}: {
  leer: () => Promise<T>;
  /** Sube con cada cambio: una lectura empezada antes del cambio no cuenta como al día. */
  versionActual: () => number;
  vigenciaMs: number;
  /** Lo que espera una visita por la copia nueva cuando ya hay una anterior. */
  esperaMs: number;
  /** Tras una falla o demora, cuánto se usa la copia anterior sin volver a esperar. */
  reintentoMs: number;
  alFallar: (error: unknown) => void;
}): Memoria<T> {
  let copia: { valor: T; version: number; leidaEn: number } | null = null;
  let enCurso: { lectura: Promise<T>; version: number } | null = null;
  /** Solo vale para la versión que falló: si llegó un cambio, la base ya contesta. */
  let pausa = { hasta: 0, version: 0 };

  function renovar(): Promise<T> {
    const version = versionActual();
    if (enCurso?.version === version) return enCurso.lectura;
    const propia = { lectura: leer(), version };
    enCurso = propia;
    propia.lectura
      .then(
        (valor) => {
          if (copia && copia.version > propia.version) return;
          copia = { valor, version: propia.version, leidaEn: Date.now() };
          pausa = { hasta: 0, version };
        },
        (error: unknown) => {
          pausa = { hasta: Date.now() + reintentoMs, version };
          alFallar(error);
        },
      )
      .finally(() => {
        if (enCurso === propia) enCurso = null;
      });
    return propia.lectura;
  }

  return {
    async obtener() {
      const anterior = copia;
      if (!anterior) return renovar();
      const version = versionActual();
      const alDia = anterior.version === version && Date.now() - anterior.leidaEn < vigenciaMs;
      const enPausa = pausa.version === version && Date.now() < pausa.hasta;
      if (alDia || enPausa) return anterior.valor;

      let reloj: ReturnType<typeof setTimeout> | undefined;
      const demora = new Promise<T>((resolver) => {
        reloj = setTimeout(() => {
          pausa = { hasta: Date.now() + reintentoMs, version };
          resolver(anterior.valor);
        }, esperaMs);
      });
      try {
        return await Promise.race([renovar().catch(() => anterior.valor), demora]);
      } finally {
        clearTimeout(reloj);
      }
    },
  };
}
