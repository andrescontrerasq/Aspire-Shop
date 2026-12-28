import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as esquema from "./esquema";

export type BaseDeDatos = ReturnType<typeof crearConexion>["db"];

/** Lo que espera quien atiende a una persona o al ERP. Las migraciones no llevan límite. */
export const TIEMPO_MAXIMO_CONSULTA_MS = 10_000;
const CONECTAR_SEGUNDOS = 5;

export function crearConexion(
  url: string,
  opciones: { maxConexiones?: number; tiempoMaximoMs?: number } = {},
) {
  const cliente = postgres(url, {
    max: opciones.maxConexiones ?? 10,
    connect_timeout: CONECTAR_SEGUNDOS,
    onnotice: () => {},
    ...(opciones.tiempoMaximoMs
      ? { connection: { statement_timeout: opciones.tiempoMaximoMs } }
      : {}),
  });
  return {
    db: drizzle(cliente, { schema: esquema }),
    cerrar: () => cliente.end({ timeout: 5 }),
  };
}
