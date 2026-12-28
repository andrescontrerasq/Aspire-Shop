import { marcosDe, referenciaDe, resumirError } from "./aviso";

// Next y Better Auth escriben en el registro los errores que nadie resolvió. El de una consulta trae
// sus valores (correo, documento, dirección) y PostgreSQL repite el dato en `detail`. Aquí se cambia
// por su código y el lugar donde pasó (ADR 0004: nada de datos personales en los registros).

const METODOS = ["error", "warn", "log", "info"] as const;
type Consola = Record<(typeof METODOS)[number], (...datos: unknown[]) => void>;

const PROTEGIDA = Symbol.for("aspire-shop.registro-protegido");
const CONSULTA_EN_TEXTO = /Failed query:[\s\S]*/;

function esDeLaBase(error: unknown): boolean {
  for (let actual = error, nivel = 0; actual instanceof Error && nivel < 5; nivel++) {
    if ("params" in actual || "detail" in actual || "severity" in actual) return true;
    actual = actual.cause;
  }
  return false;
}

function limpiar(dato: unknown): unknown {
  if (typeof dato === "string") {
    return dato.replace(CONSULTA_EN_TEXTO, "Failed query: [datos ocultos]");
  }
  if (dato instanceof Error) {
    if (!esDeLaBase(dato)) return dato;
    const lugares = marcosDe(dato)
      .reverse()
      .map((m) => `\n    at ${m.function} (${m.filename}:${String(m.lineno)}:${String(m.colno)})`);
    const referencia = referenciaDe(dato);
    const conReferencia = referencia ? ` (referencia ${referencia})` : "";
    return `${resumirError(dato)} en una consulta a la base${conReferencia}${lugares.join("")}`;
  }
  // Un error dentro de un objeto, como `{ error }`.
  if (typeof dato === "object" && dato !== null && Object.values(dato).some(esDeLaBase)) {
    return Object.fromEntries(Object.entries(dato).map(([clave, v]) => [clave, limpiar(v)]));
  }
  return dato;
}

export function protegerRegistro(consola: Consola): void {
  const marcada = consola as Consola & { [PROTEGIDA]?: true };
  if (marcada[PROTEGIDA]) return;
  marcada[PROTEGIDA] = true;
  for (const metodo of METODOS) {
    const original = consola[metodo].bind(consola);
    consola[metodo] = (...datos) => original(...datos.map(limpiar));
  }
}
