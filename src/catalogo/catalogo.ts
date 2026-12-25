import { Dinero } from "@/dinero/dinero";
import { claveDeFoto } from "@/fotos/almacen";
import type { Deporte, Foto, NivelDisponibilidad, ProductoCatalogo, Publico, Sku } from "./tipos";

// Arma la vista del catálogo (lo que ven las páginas) desde las filas de la copia local. Es pura:
// no toca la base (eso lo hace `repositorio.ts`), así se prueba sin ella. La tienda no decide nada
// del catálogo (regla de oro 2): aquí solo se ordena, se une y se calculan etiquetas.

export type Catalogo = {
  productos: readonly ProductoCatalogo[];
  /** Los deportes que tienen al menos un producto a la venta, en orden alfabético. */
  deportes: readonly Deporte[];
};

export type DatosCatalogo = {
  productos: readonly {
    id: string;
    codigo: string;
    nombre: string;
    descripcion: string | null;
    marcaId: string | null;
    publico: string;
    publicadoDesde: Date | null;
  }[];
  marcas: readonly { id: string; nombre: string }[];
  deportesDeProducto: readonly { productoId: string; deporteId: string; nombre: string }[];
  skus: readonly {
    id: string;
    productoId: string;
    codigo: string;
    tallaNombre: string | null;
    tallaOrden: number | null;
    colorId?: string | null;
    colorNombre: string | null;
    colorHex: string | null;
    activo: boolean;
  }[];
  /** Solo fotos ya descargadas. `colorId` nulo es la foto del producto sin color. */
  fotos?: readonly {
    productoId: string;
    colorId: string | null;
    fotoId: string;
    hash: string;
    ancho: number;
    alto: number;
  }[];
  precios: readonly { skuId: string; precio: string; precioAnterior: string | null }[];
  niveles: readonly { skuId: string; nivel: string }[];
};

/** Días que un producto se muestra como «Nuevo» desde que el ERP lo publicó. */
export const DIAS_COMO_NUEVO = 30;

// Un producto sin variantes (un balón) no trae talla ni color: se muestran como una sola opción.
const TALLA_UNICA = { nombre: "Única", orden: 0 } as const;
const COLOR_UNICO = { nombre: "Único", hex: "#8c8f98" } as const;

const PUBLICOS: readonly Publico[] = ["hombre", "mujer", "nino", "nina", "unisex"];
const NIVELES: readonly NivelDisponibilidad[] = ["disponible", "ultimas", "agotado"];

/** Texto de la URL a partir del nombre: sin tildes, en minúscula y con guiones («Fútbol» → «futbol»). */
export function slugDe(nombre: string): string {
  return nombre
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function etiquetaDe(
  publicadoDesde: Date | null,
  skus: readonly Sku[],
  ahora: Date,
): ProductoCatalogo["etiqueta"] {
  if (skus.some((sku) => sku.precioAnterior !== null)) return "oferta";
  if (publicadoDesde) {
    const dias = (ahora.getTime() - publicadoDesde.getTime()) / 86_400_000;
    if (dias >= 0 && dias <= DIAS_COMO_NUEVO) return "nuevo";
  }
  return null;
}

function agrupar<T>(items: readonly T[], clave: (item: T) => string): Map<string, T[]> {
  const grupos = new Map<string, T[]>();
  for (const item of items) {
    const lista = grupos.get(clave(item)) ?? [];
    lista.push(item);
    grupos.set(clave(item), lista);
  }
  return grupos;
}

/**
 * Solo entran los productos publicados con al menos un SKU activo. Sin dato de disponibilidad un
 * SKU se trata como agotado: no se ofrece lo que no se pudo confirmar.
 */
export function armarCatalogo(datos: DatosCatalogo, ahora: Date = new Date()): Catalogo {
  const marcas = new Map(datos.marcas.map((m) => [m.id, m.nombre]));
  const precios = new Map(datos.precios.map((p) => [p.skuId, p]));
  const niveles = new Map(datos.niveles.map((n) => [n.skuId, n.nivel]));
  const skusDe = agrupar(
    datos.skus.filter((sku) => sku.activo),
    (sku) => sku.productoId,
  );
  const deportesDe = agrupar(datos.deportesDeProducto, (d) => d.productoId);
  const fotos = new Map<string, Foto>();
  for (const f of datos.fotos ?? []) {
    fotos.set(`${f.productoId}|${f.colorId ?? ""}`, {
      clave: claveDeFoto(f.fotoId, f.hash),
      ancho: f.ancho,
      alto: f.alto,
    });
  }

  // Dos deportes con el mismo texto de URL no pueden convivir: gana el primero por nombre e id.
  const slugs = new Map<string, string>();
  const deportePorId = new Map<string, Deporte>();
  const todos = [...new Map(datos.deportesDeProducto.map((d) => [d.deporteId, d])).values()].sort(
    (a, b) => a.nombre.localeCompare(b.nombre, "es") || a.deporteId.localeCompare(b.deporteId),
  );
  for (const { deporteId, nombre } of todos) {
    const slug = slugDe(nombre);
    if (slug === "" || slugs.has(slug)) continue;
    slugs.set(slug, deporteId);
    deportePorId.set(deporteId, { slug, nombre });
  }

  const productos: ProductoCatalogo[] = [];
  for (const producto of [...datos.productos].sort((a, b) => a.codigo.localeCompare(b.codigo))) {
    const skus: Sku[] = (skusDe.get(producto.id) ?? [])
      .map((sku) => {
        const precio = precios.get(sku.id);
        const nivel = niveles.get(sku.id);
        return {
          id: sku.id,
          codigo: sku.codigo,
          talla:
            sku.tallaNombre === null
              ? TALLA_UNICA
              : { nombre: sku.tallaNombre, orden: sku.tallaOrden ?? 0 },
          color:
            sku.colorNombre === null
              ? { ...COLOR_UNICO, foto: fotos.get(`${producto.id}|`) ?? null }
              : {
                  nombre: sku.colorNombre,
                  hex: sku.colorHex ?? COLOR_UNICO.hex,
                  foto: fotos.get(`${producto.id}|${sku.colorId ?? ""}`) ?? null,
                },
          precio: precio ? Dinero.desde(precio.precio) : null,
          precioAnterior: precio?.precioAnterior ? Dinero.desde(precio.precioAnterior) : null,
          nivel: NIVELES.find((n) => n === nivel) ?? "agotado",
        };
      })
      // El ERP no ordena los colores: por talla, luego por nombre de color (orden estable y
      // predecible; el primer color es el que abre la ficha).
      .sort(
        (a, b) =>
          a.talla.orden - b.talla.orden ||
          a.color.nombre.localeCompare(b.color.nombre, "es") ||
          a.codigo.localeCompare(b.codigo),
      );
    if (skus.length === 0) continue;

    const deportes = (deportesDe.get(producto.id) ?? [])
      .map((d) => deportePorId.get(d.deporteId))
      .filter((d): d is Deporte => d !== undefined)
      .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
    productos.push({
      codigo: producto.codigo,
      nombre: producto.nombre,
      descripcion: producto.descripcion ?? "",
      marca: producto.marcaId === null ? null : (marcas.get(producto.marcaId) ?? null),
      deportes,
      publico: PUBLICOS.find((p) => p === producto.publico) ?? "unisex",
      etiqueta: etiquetaDe(producto.publicadoDesde, skus, ahora),
      skus,
    });
  }

  const conProductos = new Set(productos.flatMap((p) => p.deportes.map((d) => d.slug)));
  const deportes = [...deportePorId.values()]
    .filter((d) => conProductos.has(d.slug))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  return { productos, deportes };
}

/** Búsqueda por código exacto. Un recorrido de la lista: un código raro nunca toca el prototipo. */
export function buscarProducto(catalogo: Catalogo, codigo: string): ProductoCatalogo | undefined {
  return catalogo.productos.find((producto) => producto.codigo === codigo);
}

/** Búsqueda de un SKU por código en todo el catálogo, con su producto. */
export function buscarSku(
  catalogo: Catalogo,
  codigo: string,
): { producto: ProductoCatalogo; sku: Sku } | undefined {
  for (const producto of catalogo.productos) {
    const sku = producto.skus.find((candidato) => candidato.codigo === codigo);
    if (sku) return { producto, sku };
  }
  return undefined;
}

export function deporteDeSlug(catalogo: Catalogo, slug: string): Deporte | undefined {
  return catalogo.deportes.find((deporte) => deporte.slug === slug);
}

export function productosDeDeporte(catalogo: Catalogo, slug: string): ProductoCatalogo[] {
  return catalogo.productos.filter((p) => p.deportes.some((d) => d.slug === slug));
}
