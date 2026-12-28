import { entorno } from "@/config/servidor";
import { crearConexion, TIEMPO_MAXIMO_CONSULTA_MS } from "./cliente";

// Una sola conexión (con su grupo) por proceso del servidor, creada al primer uso. Solo se importa
// desde código que corre en el servidor: lee `DATABASE_URL`.

let conexion: ReturnType<typeof crearConexion> | undefined;

export function baseDeDatos() {
  conexion ??= crearConexion(entorno.DATABASE_URL, {
    maxConexiones: 5,
    tiempoMaximoMs: TIEMPO_MAXIMO_CONSULTA_MS,
  });
  return conexion.db;
}
