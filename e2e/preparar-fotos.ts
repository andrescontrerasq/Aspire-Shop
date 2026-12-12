import { sql } from "drizzle-orm";
import type { BaseDeDatos } from "../src/db/cliente";
import { claveDeFoto, crearAlmacenDeCarpeta } from "../src/fotos/almacen";
import { CARPETA_FOTOS_E2E, FOTO_E2E, JPEG_DE_PRUEBA } from "./datos-fotos";

// Deja una foto principal ya «descargada» en el producto de ejemplo: el archivo en la carpeta de
// fotos de las e2e, su anuncio (`fotos_principales`) y su registro de descargada.
export async function prepararFotoDeEjemplo(db: BaseDeDatos): Promise<void> {
  await crearAlmacenDeCarpeta(CARPETA_FOTOS_E2E).guardar(
    claveDeFoto(FOTO_E2E.fotoId, FOTO_E2E.hash),
    JPEG_DE_PRUEBA,
  );
  await db.execute(
    sql`delete from fotos_principales
        where producto_id in (select id from productos where codigo = ${FOTO_E2E.codigoProducto})`,
  );
  await db.execute(
    sql`insert into fotos_principales (producto_id, color_id, foto_id, hash, ancho, alto)
        select p.id, s.color_id, ${FOTO_E2E.fotoId}, ${FOTO_E2E.hash}, ${FOTO_E2E.ancho}, ${FOTO_E2E.alto}
        from productos p join skus s on s.producto_id = p.id
        where p.codigo = ${FOTO_E2E.codigoProducto} and s.color_nombre = ${FOTO_E2E.color}
        group by p.id, s.color_id`,
  );
  await db.execute(sql`delete from fotos_en_tienda where foto_id = ${FOTO_E2E.fotoId}`);
  await db.execute(
    sql`insert into fotos_en_tienda (foto_id, hash) values (${FOTO_E2E.fotoId}, ${FOTO_E2E.hash})`,
  );
}
