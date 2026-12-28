import { catalogoCambio } from "@/catalogo/actual";
import { entorno } from "@/config/servidor";
import { baseDeDatos } from "@/db/servidor";
import type { AlmacenDeFotos } from "./almacen";
import { crearAlmacenDeCarpeta } from "./almacen";
import { crearAlmacenDeR2 } from "./almacen-r2";
import { descargarFoto } from "./cliente-fotos";
import { sincronizarFotos, type ResultadoSincronizacion } from "./sincronizar";
import { crearSincronizador, type Sincronizador } from "./sincronizador";

// Piezas de fotos del proceso del servidor, creadas al primer uso (ADR 0008).

const CARPETA_POR_DEFECTO = "./.datos/fotos";

function crearAlmacen(): AlmacenDeFotos {
  if (entorno.FOTOS_ALMACEN === "r2") {
    // La validación del entorno ya exigió estas cuatro variables.
    return crearAlmacenDeR2({
      cuentaId: entorno.R2_CUENTA_ID!,
      bucket: entorno.R2_BUCKET_FOTOS!,
      accessKeyId: entorno.R2_ACCESS_KEY_ID!,
      secretAccessKey: entorno.R2_SECRET_ACCESS_KEY!,
    });
  }
  return crearAlmacenDeCarpeta(entorno.FOTOS_CARPETA ?? CARPETA_POR_DEFECTO);
}

let almacen: AlmacenDeFotos | undefined;
export function almacenDeFotos(): AlmacenDeFotos {
  almacen ??= crearAlmacen();
  return almacen;
}

/** Sin la API del ERP configurada no hay de dónde bajar fotos: devuelve `null`. */
export async function sincronizarFotosDelErp(): Promise<ResultadoSincronizacion | null> {
  const { ERP_API_URL: url, ERP_API_TOKEN: token } = entorno;
  if (url === undefined || token === undefined) return null;
  return sincronizarFotos({
    db: baseDeDatos(),
    almacen: almacenDeFotos(),
    descargar: (fotoId) => descargarFoto({ url, token }, fotoId),
  });
}

let sincronizador: Sincronizador | undefined;
/** Sincronizador de fotos del proceso: una corrida a la vez, aunque lleguen muchos eventos. */
export function sincronizadorDeFotos(): Sincronizador {
  sincronizador ??= crearSincronizador(
    async () => {
      const r = await sincronizarFotosDelErp();
      if (r && r.descargadas > 0) catalogoCambio();
      if (r && (r.descargadas > 0 || r.fallidas > 0 || r.noEncontradas > 0)) {
        console.info(JSON.stringify({ fotos: "sincronizadas", ...r }));
      }
    },
    {
      // Solo el tipo del error: el mensaje podría traer la URL o datos.
      alFallar: (error) =>
        console.error(
          "[fotos] fallo al sincronizar",
          error instanceof Error ? error.name : "error",
        ),
    },
  );
  return sincronizador;
}
