import type { Entorno } from "@/config/entorno";
import { crearAlmacenDeCarpeta, type AlmacenDeFotos } from "./almacen";
import { crearAlmacenDeR2 } from "./almacen-r2";

const CARPETA_POR_DEFECTO = "./.datos/fotos";

/**
 * El almacén que manda la configuración. Lo usan por igual la tienda y los comandos: si uno guardara
 * en otro lugar, la foto quedaría anotada como descargada y saldría rota.
 */
export function crearAlmacenDelEntorno(
  entorno: Pick<
    Entorno,
    | "FOTOS_ALMACEN"
    | "FOTOS_CARPETA"
    | "R2_CUENTA_ID"
    | "R2_BUCKET_FOTOS"
    | "R2_ACCESS_KEY_ID"
    | "R2_SECRET_ACCESS_KEY"
  >,
  enviar?: (peticion: Request) => Promise<Response>,
): AlmacenDeFotos {
  if (entorno.FOTOS_ALMACEN !== "r2") {
    return crearAlmacenDeCarpeta(entorno.FOTOS_CARPETA ?? CARPETA_POR_DEFECTO);
  }
  // La validación del entorno ya exigió estas cuatro variables.
  return crearAlmacenDeR2({
    cuentaId: entorno.R2_CUENTA_ID!,
    bucket: entorno.R2_BUCKET_FOTOS!,
    accessKeyId: entorno.R2_ACCESS_KEY_ID!,
    secretAccessKey: entorno.R2_SECRET_ACCESS_KEY!,
    ...(enviar ? { fetch: enviar } : {}),
  });
}
