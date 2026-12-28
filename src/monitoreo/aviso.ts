import { randomUUID } from "node:crypto";

// Arma el aviso de un error para Sentry (docs/guias/monitoreo.md). Solo viaja lo que está escrito aquí:
// tipo y código del error, en qué archivo y línea pasó, y la ruta sin sus valores. El mensaje nunca:
// el de una consulta fallida trae los datos de la persona.

export type Destino = { url: string; clave: string };

/** DSN de Sentry: `https://<clave pública>@<servidor>/<proyecto>`. */
export function leerDsn(dsn: string): Destino | null {
  if (!URL.canParse(dsn)) return null;
  const { protocol, username, host, pathname } = new URL(dsn);
  const proyecto = /^\/(\d+)$/.exec(pathname)?.[1];
  if (protocol !== "https:" || !/^\w+$/.test(username) || !proyecto) return null;
  return { url: `https://${host}/api/${proyecto}/envelope/`, clave: username };
}

/** El código de PostgreSQL o de red (`57014`, `ECONNREFUSED`), aunque esté en la causa. */
export function codigoDeError(error: unknown): string | null {
  for (let actual = error, nivel = 0; nivel < 4; nivel++) {
    if (typeof actual !== "object" || actual === null) return null;
    const { code, cause } = actual as { code?: unknown; cause?: unknown };
    if (typeof code === "string" && /^[A-Z0-9_]{3,40}$/.test(code)) return code;
    actual = cause;
  }
  return null;
}

const nombreDe = (error: unknown): string =>
  error instanceof Error ? (/^\w{1,60}$/.test(error.name) ? error.name : "Error") : "Desconocido";

/** Para los registros: el tipo y el código, sin el mensaje. */
export const resumirError = (error: unknown): string =>
  [nombreDe(error), codigoDeError(error)].filter(Boolean).join(" ");

const MARCO = /^\s*at (?:async )?(?:(\S.*?) \()?(?:file:\/\/\/?)?([^()]+):(\d+):(\d+)\)?$/;

/** El código de referencia que la página de error le muestra a la clienta. */
export function referenciaDe(error: unknown): string | null {
  const digest = error instanceof Error ? (error as { digest?: unknown }).digest : null;
  return typeof digest === "string" && /^[\w@]{1,40}$/.test(digest) ? digest : null;
}

/** De la más antigua a la más reciente, como lo pide Sentry. */
export function marcosDe(error: unknown) {
  if (!(error instanceof Error) || !error.stack) return [];
  // La pila empieza con el mensaje, que puede traer varias líneas con datos: se corta.
  const inicio = error.message ? error.stack.indexOf(error.message) : 0;
  if (inicio < 0) return [];
  const raiz = `${process.cwd().replaceAll("\\", "/")}/`;
  return error.stack
    .slice(inicio + error.message.length)
    .split("\n")
    .flatMap((linea) => {
      const [, funcion, archivo, renglon, columna] = MARCO.exec(linea) ?? [];
      if (!archivo) return [];
      const filename = archivo.replaceAll("\\", "/").replace(raiz, "");
      return {
        filename,
        function: funcion ?? "?",
        lineno: Number(renglon),
        colno: Number(columna),
        in_app: !filename.startsWith("node:") && !filename.includes("node_modules"),
      };
    })
    .reverse();
}

export function armarAviso({
  destino,
  error,
  lugar,
  entorno,
  ahora,
}: {
  destino: Destino;
  error: unknown;
  /** Un nombre fijo o la ruta sin sus valores (`/producto/[codigo]`), nunca la dirección visitada. */
  lugar: string;
  entorno: string;
  ahora: Date;
}): { url: string; cuerpo: string } {
  const id = randomUUID().replaceAll("-", "");
  const referencia = referenciaDe(error);
  const evento = {
    event_id: id,
    timestamp: ahora.getTime() / 1000,
    platform: "node",
    level: "error",
    environment: entorno,
    transaction: lugar,
    ...(referencia ? { tags: { referencia } } : {}),
    exception: {
      values: [
        {
          type: nombreDe(error),
          value: codigoDeError(error) ?? "",
          stacktrace: { frames: marcosDe(error) },
        },
      ],
    },
  };
  return {
    url: `${destino.url}?sentry_version=7&sentry_key=${destino.clave}`,
    cuerpo: [{ event_id: id, sent_at: ahora.toISOString() }, { type: "event" }, evento]
      .map((parte) => JSON.stringify(parte))
      .join("\n"),
  };
}
