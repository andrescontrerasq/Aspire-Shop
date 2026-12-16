import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import type { Evento } from "../../contratos/esquemas";
import type { BaseDeDatos } from "@/db/cliente";
import { procesarEvento } from "@/eventos/procesar";
import { aplicarEvento } from "./aplicar";
import { PRODUCTOS_CATALOGO } from "./ejemplo";

// Siembra el catálogo de EJEMPLO en una base local o de pruebas. Pasa por los mismos aplicadores
// que los eventos reales del ERP, así lo que se prueba es el camino de verdad. Nunca se usa en
// producción: borra el catálogo. Sin precios (los pone el ERP): las páginas dicen «por confirmar».

/** UUID estable a partir de un texto: la misma siembra produce siempre los mismos ids. */
function uuidDe(texto: string): string {
  const hex = createHash("sha1").update(`aspire-shop-ejemplo:${texto}`).digest("hex");
  const variante = ((Number.parseInt(hex.slice(16, 18), 16) & 0x3f) | 0x80).toString(16);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-${variante}${hex.slice(18, 20)}-${hex.slice(20, 32)}`;
}

const AYER = 86_400_000;

export function eventosDeEjemplo(ahora: Date = new Date()): Evento[] {
  const eventos: Evento[] = [];
  let version = 0;
  const base = (tipo: Evento["tipo"], entidad: string) => ({
    id: uuidDe(`evento:${tipo}:${entidad}`),
    entidad_id: uuidDe(entidad),
    version: String(++version),
    ocurrido_en: ahora.toISOString(),
    esquema: 1 as const,
    tipo,
  });

  for (const producto of PRODUCTOS_CATALOGO) {
    // «Nuevo» sale de la fecha de publicación: el producto de ejemplo marcado así se publicó ayer.
    const publicadoDesde = new Date(
      ahora.getTime() - (producto.etiqueta === "nuevo" ? AYER : 90 * AYER),
    );
    eventos.push({
      ...base("producto", `producto:${producto.codigo}`),
      tipo: "producto",
      datos: {
        codigo: producto.codigo,
        nombre: producto.nombre,
        descripcion: producto.descripcion,
        subcategoria_id: uuidDe("subcategoria:ejemplo"),
        marca_id: null,
        grupo_tallas: "ejemplo",
        publicado: true,
        deportes: producto.deportes.map((d) => ({
          id: uuidDe(`deporte:${d.slug}`),
          nombre: d.nombre,
        })),
        publico: producto.publico,
        publicado_desde: publicadoDesde.toISOString(),
        skus: producto.skus.map((sku) => ({
          id: uuidDe(`sku:${sku.codigo}`),
          codigo: sku.codigo,
          talla: sku.talla,
          color: {
            id: uuidDe(`color:${sku.color.nombre}`),
            nombre: sku.color.nombre,
            hex: sku.color.hex,
          },
          activo: true,
        })),
        fotos_principales: [],
        en_liquidacion: false,
      },
    });
    for (const sku of producto.skus) {
      eventos.push({
        ...base("disponibilidad", `sku:${sku.codigo}`),
        tipo: "disponibilidad",
        datos: { nivel: sku.nivel },
      });
    }
  }
  return eventos;
}

const TABLAS_DEL_CATALOGO = sql`truncate table
  eventos_procesados, versiones_entidad, producto_deportes, deportes, fotos_principales, skus,
  productos, precios_sku, disponibilidad_sku, categorias, marcas cascade`;

/** Vacía el catálogo y los registros de eventos, y aplica el catálogo de ejemplo. */
export async function sembrarCatalogoDeEjemplo(db: BaseDeDatos, ahora: Date = new Date()) {
  await db.execute(TABLAS_DEL_CATALOGO);
  const eventos = eventosDeEjemplo(ahora);
  for (const evento of eventos) await procesarEvento(db, evento, aplicarEvento);
  return eventos.length;
}
