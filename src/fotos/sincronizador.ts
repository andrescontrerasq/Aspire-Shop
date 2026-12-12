// Ejecuta una tarea de a una vez. Si llegan solicitudes mientras corre, se juntan en una sola
// repetición al terminar: así 100 eventos seguidos no lanzan 100 sincronizaciones. Un fallo se
// informa a `alFallar` y no rompe al que llamó (recibir un evento nunca debe fallar por una foto).

export type Sincronizador = {
  /** Pide una corrida. Si ya hay una, se repite una vez al terminar. */
  solicitar: () => Promise<void>;
  /** Se resuelve cuando no queda nada corriendo ni pendiente. */
  inactivo: () => Promise<void>;
};

export function crearSincronizador(
  tarea: () => Promise<void>,
  opciones: { alFallar?: (error: unknown) => void } = {},
): Sincronizador {
  let corriendo: Promise<void> | null = null;
  let pendiente = false;

  async function bucle() {
    do {
      pendiente = false;
      try {
        await tarea();
      } catch (error) {
        opciones.alFallar?.(error);
      }
    } while (pendiente);
  }

  function solicitar(): Promise<void> {
    if (corriendo) {
      pendiente = true;
      return corriendo;
    }
    corriendo = bucle().finally(() => {
      corriendo = null;
    });
    return corriendo;
  }

  return {
    solicitar,
    async inactivo() {
      while (corriendo) await corriendo;
    },
  };
}
