import { and, eq, notInArray, sql } from "drizzle-orm";
import type { Evento } from "../../contratos/esquemas";
import {
  categorias,
  deportes,
  disponibilidadSku,
  fotosPrincipales,
  marcas,
  preciosSku,
  productoDeportes,
  productos,
  skus,
} from "@/db/esquema";
import { Dinero } from "@/dinero/dinero";
import type { Transaccion } from "@/eventos/procesar";
import { aplicarClienteAnonimizado } from "@/cuentas/anonimizar";
import { aplicarPedidoAnonimizado } from "@/pedidos/anonimizar";

// Aplica un evento del ERP ya verificado (firma, esquema, id y versión) a la copia local del
// catálogo. Cada evento trae el estado COMPLETO de su entidad: se reemplaza, no se mezcla, así un
// evento perdido lo corrige el siguiente (spec tienda.md, sección 4.1).

type DatosDe<T extends Evento["tipo"]> = Extract<Evento, { tipo: T }>["datos"];

async function aplicarCategoria(tx: Transaccion, id: string, datos: DatosDe<"categoria">) {
  const valores = {
    nombre: datos.nombre,
    padreId: datos.padre_id,
    orden: datos.orden,
    activo: datos.activo,
  };
  await tx
    .insert(categorias)
    .values({ id, ...valores })
    .onConflictDoUpdate({ target: categorias.id, set: { ...valores, actualizadoEn: sql`now()` } });
}

async function aplicarMarca(tx: Transaccion, id: string, datos: DatosDe<"marca">) {
  const valores = { nombre: datos.nombre, activo: datos.activo };
  await tx
    .insert(marcas)
    .values({ id, ...valores })
    .onConflictDoUpdate({ target: marcas.id, set: { ...valores, actualizadoEn: sql`now()` } });
}

async function aplicarProducto(tx: Transaccion, id: string, datos: DatosDe<"producto">) {
  const valores = {
    codigo: datos.codigo,
    nombre: datos.nombre,
    descripcion: datos.descripcion,
    subcategoriaId: datos.subcategoria_id,
    marcaId: datos.marca_id,
    grupoTallas: datos.grupo_tallas,
    publicado: datos.publicado,
    publico: datos.publico,
    publicadoDesde: datos.publicado_desde === null ? null : new Date(datos.publicado_desde),
  };
  await tx
    .insert(productos)
    .values({ id, ...valores })
    .onConflictDoUpdate({ target: productos.id, set: { ...valores, actualizadoEn: sql`now()` } });

  // Deportes: se reemplaza la lista completa del producto.
  for (const deporte of datos.deportes) {
    await tx
      .insert(deportes)
      .values(deporte)
      .onConflictDoUpdate({
        target: deportes.id,
        set: { nombre: deporte.nombre, actualizadoEn: sql`now()` },
      });
  }
  await tx.delete(productoDeportes).where(eq(productoDeportes.productoId, id));
  if (datos.deportes.length > 0) {
    await tx
      .insert(productoDeportes)
      .values(datos.deportes.map((d) => ({ productoId: id, deporteId: d.id })));
  }

  // SKUs: los de la lista se actualizan; los que ya no vienen se desactivan, no se borran
  // (un carrito puede tenerlos todavía).
  for (const sku of datos.skus) {
    const campos = {
      productoId: id,
      codigo: sku.codigo,
      tallaNombre: sku.talla?.nombre ?? null,
      tallaOrden: sku.talla?.orden ?? null,
      colorId: sku.color?.id ?? null,
      colorNombre: sku.color?.nombre ?? null,
      colorHex: sku.color?.hex ?? null,
      activo: sku.activo,
    };
    await tx
      .insert(skus)
      .values({ id: sku.id, ...campos })
      .onConflictDoUpdate({ target: skus.id, set: campos });
  }
  const vigentes = datos.skus.map((s) => s.id);
  await tx
    .update(skus)
    .set({ activo: false })
    .where(
      vigentes.length > 0
        ? and(eq(skus.productoId, id), notInArray(skus.id, vigentes))
        : eq(skus.productoId, id),
    );

  // Foto principal por color: se reemplazan todas.
  await tx.delete(fotosPrincipales).where(eq(fotosPrincipales.productoId, id));
  if (datos.fotos_principales.length > 0) {
    await tx.insert(fotosPrincipales).values(
      datos.fotos_principales.map((f) => ({
        productoId: id,
        colorId: f.color_id,
        fotoId: f.id,
        hash: f.hash.toLowerCase(),
        ancho: f.ancho,
        alto: f.alto,
      })),
    );
  }
}

/** El precio anterior solo se guarda si de verdad es mayor: nunca se muestra un tachado falso. */
export function precioAnteriorValido(precio: string, anterior: string | null): string | null {
  if (anterior === null) return null;
  return Dinero.desde(anterior).esMayorQue(Dinero.desde(precio)) ? anterior : null;
}

async function aplicarPrecio(tx: Transaccion, skuId: string, datos: DatosDe<"precio">) {
  const valores = {
    precio: datos.precio,
    precioAnterior: precioAnteriorValido(datos.precio, datos.precio_anterior),
  };
  await tx
    .insert(preciosSku)
    .values({ skuId, ...valores })
    .onConflictDoUpdate({
      target: preciosSku.skuId,
      set: { ...valores, actualizadoEn: sql`now()` },
    });
}

async function aplicarDisponibilidad(
  tx: Transaccion,
  skuId: string,
  datos: DatosDe<"disponibilidad">,
) {
  await tx
    .insert(disponibilidadSku)
    .values({ skuId, nivel: datos.nivel })
    .onConflictDoUpdate({
      target: disponibilidadSku.skuId,
      set: { nivel: datos.nivel, actualizadoEn: sql`now()` },
    });
}

export async function aplicarEvento(tx: Transaccion, evento: Evento): Promise<void> {
  switch (evento.tipo) {
    case "categoria":
      return aplicarCategoria(tx, evento.entidad_id, evento.datos);
    case "marca":
      return aplicarMarca(tx, evento.entidad_id, evento.datos);
    case "producto":
      return aplicarProducto(tx, evento.entidad_id, evento.datos);
    case "precio":
      return aplicarPrecio(tx, evento.entidad_id, evento.datos);
    case "disponibilidad":
      return aplicarDisponibilidad(tx, evento.entidad_id, evento.datos);
    case "tarifa_envio":
      // Las tarifas se usan en el checkout (W5); por ahora solo se confirma la recepción.
      return;
    case "cliente_anonimizado":
      // No es del catálogo, pero llega por el mismo receptor: borra la cuenta de la tienda.
      return aplicarClienteAnonimizado(tx, evento);
    case "pedido_anonimizado":
      // Vacía los datos de un pedido, sin tocar la cuenta.
      return aplicarPedidoAnonimizado(tx, evento);
  }
}
