import { catalogoCambio } from "@/catalogo/actual";
import { entorno } from "@/config/servidor";
import { baseDeDatos } from "@/db/servidor";
import { reportarError } from "@/monitoreo/servidor";
import type { AlmacenDeFotos } from "./almacen";
import { crearAlmacenDelEntorno } from "./almacen-del-entorno";
import { descargarFoto } from "./cliente-fotos";
import { sincronizarFotos, type ResultadoSincronizacion } from "./sincronizar";
import { crearSincronizador, type Sincronizador } from "./sincronizador";

// Piezas de fotos del proceso del servidor, creadas al primer uso (ADR 0008).

let almacen: AlmacenDeFotos | undefined;
export function almacenDeFotos(): AlmacenDeFotos {
  almacen ??= crearAlmacenDelEntorno(entorno);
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
      alFallar: (error) => reportarError("fotos", error),
    },
  );
  return sincronizador;
}
