import { and, eq } from "drizzle-orm";
import type { BaseDeDatos } from "@/db/cliente";
import {
  deportes,
  disponibilidadSku,
  fotosEnTienda,
  fotosPrincipales,
  marcas,
  preciosSku,
  productoDeportes,
  productos,
  skus,
} from "@/db/esquema";
import { armarCatalogo, type Catalogo } from "./catalogo";

// Lee la copia local del catálogo (la que llena el receptor de eventos del ERP) y arma la vista
// para las páginas. Solo productos publicados. Nunca trae costos ni cantidades: no existen aquí.

/** Lee y arma el catálogo desde una base dada (también lo usan las pruebas de integración). */
export async function leerCatalogo(db: BaseDeDatos, ahora: Date = new Date()): Promise<Catalogo> {
  const [
    filasProductos,
    filasMarcas,
    filasDeportes,
    filasSkus,
    filasPrecios,
    filasNiveles,
    filasFotos,
  ] = await Promise.all([
    db
      .select({
        id: productos.id,
        codigo: productos.codigo,
        nombre: productos.nombre,
        descripcion: productos.descripcion,
        marcaId: productos.marcaId,
        publico: productos.publico,
        publicadoDesde: productos.publicadoDesde,
      })
      .from(productos)
      .where(eq(productos.publicado, true)),
    db.select({ id: marcas.id, nombre: marcas.nombre }).from(marcas),
    db
      .select({
        productoId: productoDeportes.productoId,
        deporteId: deportes.id,
        nombre: deportes.nombre,
      })
      .from(productoDeportes)
      .innerJoin(deportes, eq(deportes.id, productoDeportes.deporteId)),
    db
      .select({
        id: skus.id,
        productoId: skus.productoId,
        codigo: skus.codigo,
        tallaNombre: skus.tallaNombre,
        tallaOrden: skus.tallaOrden,
        colorId: skus.colorId,
        colorNombre: skus.colorNombre,
        colorHex: skus.colorHex,
        activo: skus.activo,
      })
      .from(skus),
    db
      .select({
        skuId: preciosSku.skuId,
        precio: preciosSku.precio,
        precioAnterior: preciosSku.precioAnterior,
      })
      .from(preciosSku),
    db
      .select({ skuId: disponibilidadSku.skuId, nivel: disponibilidadSku.nivel })
      .from(disponibilidadSku),
    // Solo las fotos que ya están en el almacén de la tienda (nunca una imagen rota).
    db
      .select({
        productoId: fotosPrincipales.productoId,
        colorId: fotosPrincipales.colorId,
        fotoId: fotosPrincipales.fotoId,
        hash: fotosPrincipales.hash,
        ancho: fotosPrincipales.ancho,
        alto: fotosPrincipales.alto,
      })
      .from(fotosPrincipales)
      .innerJoin(
        fotosEnTienda,
        and(
          eq(fotosEnTienda.fotoId, fotosPrincipales.fotoId),
          eq(fotosEnTienda.hash, fotosPrincipales.hash),
        ),
      ),
  ]);

  return armarCatalogo(
    {
      productos: filasProductos,
      marcas: filasMarcas,
      deportesDeProducto: filasDeportes,
      skus: filasSkus,
      precios: filasPrecios,
      niveles: filasNiveles,
      fotos: filasFotos,
    },
    ahora,
  );
}
