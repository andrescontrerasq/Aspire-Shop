import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import type { BaseDeDatos } from "@/db/cliente";
import { fotosEnTienda, fotosPrincipales } from "@/db/esquema";
import { claveDeFoto, type AlmacenDeFotos } from "./almacen";
import type { ResultadoDescarga } from "./cliente-fotos";
import { esJpegCompleto } from "./jpeg";

// Descarga las fotos principales que la tienda conoce (por los eventos del ERP) y aún no tiene en
// su almacén (spec tienda.md 4.7: se baja una vez y se sirve desde la tienda). Idempotente: lo que
// ya está no se vuelve a pedir. Un fallo en una foto no frena a las demás.
//
// Solo devuelve conteos: el registro nunca lleva ids, hashes, la URL ni el token.

export type ResultadoSincronizacion = {
  descargadas: number;
  yaEstaban: number;
  noEncontradas: number;
  fallidas: number;
};

export type DependenciasSincronizacion = {
  db: BaseDeDatos;
  almacen: AlmacenDeFotos;
  descargar: (fotoId: string) => Promise<ResultadoDescarga>;
  /** Descargas a la vez. El ERP admite 120 por minuto por token. */
  concurrencia?: number;
};

const sha256 = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");

export async function sincronizarFotos(
  deps: DependenciasSincronizacion,
): Promise<ResultadoSincronizacion> {
  const filas = await deps.db
    .selectDistinct({ fotoId: fotosPrincipales.fotoId, hash: fotosPrincipales.hash })
    .from(fotosPrincipales)
    .orderBy(sql`${fotosPrincipales.fotoId}`);

  const resultado: ResultadoSincronizacion = {
    descargadas: 0,
    yaEstaban: 0,
    noEncontradas: 0,
    fallidas: 0,
  };

  // Solo lo que está en el almacén se anota como disponible para mostrar.
  async function anotar(fotoId: string, hash: string): Promise<void> {
    await deps.db
      .insert(fotosEnTienda)
      .values({ fotoId, hash: hash.toLowerCase() })
      .onConflictDoNothing();
  }

  async function procesar(fotoId: string, hash: string): Promise<void> {
    try {
      const clave = claveDeFoto(fotoId, hash);
      if (await deps.almacen.existe(clave)) {
        await anotar(fotoId, hash);
        resultado.yaEstaban++;
        return;
      }
      const descarga = await deps.descargar(fotoId);
      if (!descarga.ok) {
        if (descarga.motivo === "no_encontrada") resultado.noEncontradas++;
        else resultado.fallidas++;
        return;
      }
      // Lo guardado debe ser exactamente lo que el evento anunció: JPEG completo y mismo SHA-256.
      if (!esJpegCompleto(descarga.bytes) || sha256(descarga.bytes) !== hash.toLowerCase()) {
        resultado.fallidas++;
        return;
      }
      await deps.almacen.guardar(clave, descarga.bytes);
      await anotar(fotoId, hash);
      resultado.descargadas++;
    } catch {
      resultado.fallidas++;
    }
  }

  const pendientes = [...filas];
  const trabajadores = Array.from(
    { length: Math.max(1, Math.min(deps.concurrencia ?? 4, pendientes.length)) },
    async () => {
      for (let fila = pendientes.shift(); fila; fila = pendientes.shift()) {
        await procesar(fila.fotoId, fila.hash);
      }
    },
  );
  await Promise.all(trabajadores);
  return resultado;
}
