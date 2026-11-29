import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as esquema from "./esquema";

export type BaseDeDatos = ReturnType<typeof crearConexion>["db"];

export function crearConexion(url: string, opciones: { maxConexiones?: number } = {}) {
  const cliente = postgres(url, { max: opciones.maxConexiones ?? 10, onnotice: () => {} });
  return {
    db: drizzle(cliente, { schema: esquema }),
    cerrar: () => cliente.end({ timeout: 5 }),
  };
}
