import { ErrorErp } from "./cliente-erp";

// Cuando el ERP falla varias veces seguidas, se deja de llamarlo un rato: la clienta no espera en cada
// visita y el ERP puede recuperarse. Solo para consultas que la página puede mostrar «por confirmar»
// (cupón y envío del carrito). Nunca para crear pedidos, pagar ni usar puntos: esas siempre se intentan.
// El estado vive en memoria de este proceso.

export type Cortacircuito = { ejecutar<T>(llamada: () => Promise<T>): Promise<T> };

/** El ERP no contestó o contestó 5xx. Un 429 responde al instante: no hay espera que ahorrar. */
const esFalla = (error: unknown): boolean =>
  error instanceof ErrorErp && (error.estado === null || error.estado >= 500);

export function crearCortacircuito({
  fallosSeguidos,
  pausaMs,
  ahora = Date.now,
}: {
  fallosSeguidos: number;
  pausaMs: number;
  ahora?: () => number;
}): Cortacircuito {
  let fallos = 0;
  let pausadoHasta: number | null = null;
  let probando = false;

  return {
    async ejecutar(llamada) {
      const esPrueba = pausadoHasta !== null;
      if (pausadoHasta !== null && (probando || ahora() < pausadoHasta)) {
        throw new ErrorErp("El ERP está en pausa por fallas seguidas.", null, true);
      }
      if (esPrueba) probando = true;
      try {
        const resultado = await llamada();
        fallos = 0;
        pausadoHasta = null;
        return resultado;
      } catch (error) {
        if (!esFalla(error)) {
          // Contestó, aunque no lo que se pedía: está en pie.
          fallos = 0;
          if (esPrueba) pausadoHasta = null;
        } else if (esPrueba) {
          pausadoHasta = ahora() + pausaMs;
        } else if (pausadoHasta === null && ++fallos >= fallosSeguidos) {
          pausadoHasta = ahora() + pausaMs;
        }
        throw error;
      } finally {
        if (esPrueba) probando = false;
      }
    },
  };
}
