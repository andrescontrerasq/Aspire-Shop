// Límite de solicitudes por ventana fija (ADR 0004). Los contadores viven en memoria: basta con una
// sola instancia de la tienda; con varias se pasa a PostgreSQL sin cambiar la interfaz.

export type ResultadoLimite =
  { permitido: true } | { permitido: false; reintentarEnSegundos: number };

type Contador = { inicio: number; cuenta: number };

export type Limitador = {
  comprobar(clave: string): ResultadoLimite;
  /** Cantidad de claves guardadas (para vigilar la memoria y para las pruebas). */
  tamano(): number;
};

const CLAVE_DESBORDE = "\u0000desborde";

export function crearLimitador(opciones: {
  ventanaMs: number;
  maxPorClave: number;
  /** Tope de todas las claves juntas: protege si alguien falsifica la IP en cada solicitud. */
  maxGlobal: number;
  /** Tope de claves en memoria; las que sobran comparten un solo cupo. */
  maxClaves: number;
  ahora?: () => number;
}): Limitador {
  const { ventanaMs, maxPorClave, maxGlobal, maxClaves } = opciones;
  const ahora = opciones.ahora ?? Date.now;
  const claves = new Map<string, Contador>();
  const global: Contador = { inicio: 0, cuenta: 0 };

  const vencido = (c: Contador, t: number) => t - c.inicio >= ventanaMs;
  const segundos = (c: Contador, t: number) =>
    Math.max(1, Math.ceil((c.inicio + ventanaMs - t) / 1000));

  function contadorDe(clave: string, t: number): Contador {
    let contador = claves.get(clave);
    if (!contador) {
      if (clave !== CLAVE_DESBORDE && claves.size >= maxClaves) {
        for (const [k, c] of claves) if (vencido(c, t)) claves.delete(k);
        if (claves.size >= maxClaves) return contadorDe(CLAVE_DESBORDE, t);
      }
      contador = { inicio: t, cuenta: 0 };
      claves.set(clave, contador);
    } else if (vencido(contador, t)) {
      contador.inicio = t;
      contador.cuenta = 0;
    }
    return contador;
  }

  return {
    comprobar(clave) {
      const t = ahora();
      const contador = contadorDe(clave, t);
      if (contador.cuenta >= maxPorClave) {
        return { permitido: false, reintentarEnSegundos: segundos(contador, t) };
      }
      if (vencido(global, t)) {
        global.inicio = t;
        global.cuenta = 0;
      }
      if (global.cuenta >= maxGlobal) {
        return { permitido: false, reintentarEnSegundos: segundos(global, t) };
      }
      contador.cuenta++;
      global.cuenta++;
      return { permitido: true };
    },
    tamano: () => claves.size,
  };
}
