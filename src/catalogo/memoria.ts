// Guarda en memoria el resultado de una lectura cara (ADR 0009). Se renueva cuando algo la invalida o
// al vencer. Si la base falla o tarda, se sigue mostrando la última copia buena.

export type Memoria<T> = { obtener(): Promise<T>; invalidar(): void };

export function crearMemoria<T>({
  leer,
  vigenciaMs,
  esperaMs,
  reintentoMs,
  alFallar,
}: {
  leer: () => Promise<T>;
  vigenciaMs: number;
  /** Lo que espera una visita por la copia nueva cuando ya hay una anterior. */
  esperaMs: number;
  /** Tras una falla o demora, cuánto se usa la copia anterior sin volver a esperar. */
  reintentoMs: number;
  alFallar: (error: unknown) => void;
}): Memoria<T> {
  let copia: { valor: T; version: number; leidaEn: number } | null = null;
  let enCurso: { lectura: Promise<T>; version: number } | null = null;
  /** Sube con cada cambio: una lectura empezada antes del cambio no cuenta como al día. */
  let version = 0;
  let sinEsperarHasta = 0;

  function renovar(): Promise<T> {
    if (enCurso?.version === version) return enCurso.lectura;
    const propia = { lectura: leer(), version };
    enCurso = propia;
    propia.lectura
      .then(
        (valor) => {
          if (copia && copia.version > propia.version) return;
          copia = { valor, version: propia.version, leidaEn: Date.now() };
          sinEsperarHasta = 0;
        },
        (error: unknown) => {
          sinEsperarHasta = Date.now() + reintentoMs;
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
      const alDia = anterior.version === version && Date.now() - anterior.leidaEn < vigenciaMs;
      if (alDia || Date.now() < sinEsperarHasta) return anterior.valor;

      let reloj: ReturnType<typeof setTimeout> | undefined;
      const demora = new Promise<T>((resolver) => {
        reloj = setTimeout(() => {
          sinEsperarHasta = Date.now() + reintentoMs;
          resolver(anterior.valor);
        }, esperaMs);
      });
      try {
        return await Promise.race([renovar().catch(() => anterior.valor), demora]);
      } finally {
        clearTimeout(reloj);
      }
    },
    invalidar() {
      version++;
      sinEsperarHasta = 0;
    },
  };
}
