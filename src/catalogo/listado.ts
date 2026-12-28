import { z } from "zod";
import { Dinero } from "@/dinero/dinero";
import { precioDesde, tallasDe } from "./producto";
import type { Color, DeporteSlug, ProductoCatalogo, Publico, Sku } from "./tipos";

// Listado con filtros en la URL (regla 6: se validan). Sirve al listado por deporte y a las
// páginas de público (/mujer, /hombre). Los precios y la disponibilidad son los de la copia del
// ERP: la tienda solo filtra y ordena, nunca decide un precio.

export const ORDENES = ["destacados", "nombre", "precio-menor", "precio-mayor"] as const;
export type Orden = (typeof ORDENES)[number];
export const ORDEN_POR_DEFECTO: Orden = "destacados";

/** Públicos que se ofrecen como filtro, en este orden. «Unisex» no se ofrece: va con todos. */
export const PUBLICOS_FILTRABLES = ["hombre", "mujer", "nino", "nina"] as const;
export type PublicoFiltrable = (typeof PUBLICOS_FILTRABLES)[number];
export const NOMBRE_PUBLICO: Record<PublicoFiltrable, string> = {
  hombre: "Hombre",
  mujer: "Mujer",
  nino: "Niño",
  nina: "Niña",
};

/** Tope del rango: soles enteros de hasta 6 cifras. */
const MAX_DIGITOS_PRECIO = 6;

export type Filtros = {
  talla?: string;
  color?: string;
  marca?: string;
  publico?: PublicoFiltrable;
  /** Soles enteros, extremos incluidos. */
  desde?: number;
  hasta?: number;
  orden?: Orden;
};
export type ClaveFiltro = "talla" | "color" | "marca";

const parametro = z.string().min(1).max(40).optional().catch(undefined);
const soles = z
  .string()
  .regex(new RegExp(`^\\d{1,${MAX_DIGITOS_PRECIO}}$`))
  .transform(Number)
  .optional()
  .catch(undefined);
const esquemaFiltros = z.object({
  talla: parametro,
  color: parametro,
  marca: parametro,
  publico: z.enum(PUBLICOS_FILTRABLES).optional().catch(undefined),
  desde: soles,
  hasta: soles,
  orden: z.enum(ORDENES).optional().catch(undefined),
});

export function leerFiltros(entrada: Record<string, unknown>): Filtros {
  const { talla, color, marca, publico, desde, hasta, orden } = esquemaFiltros.parse(entrada);
  return {
    ...(talla ? { talla } : {}),
    ...(color ? { color } : {}),
    ...(marca ? { marca } : {}),
    ...(publico ? { publico } : {}),
    ...(desde !== undefined ? { desde } : {}),
    ...(hasta !== undefined ? { hasta } : {}),
    ...(orden ? { orden } : {}),
  };
}

function enRango(precio: Sku["precio"], filtros: Filtros): boolean {
  if (precio === null) return false;
  if (filtros.desde !== undefined && Dinero.desde(String(filtros.desde)).esMayorQue(precio)) {
    return false;
  }
  if (filtros.hasta !== undefined && precio.esMayorQue(Dinero.desde(String(filtros.hasta)))) {
    return false;
  }
  return true;
}

/**
 * Público: hombre, mujer, niño o niña incluyen lo unisex. Talla, color y precio deben darse
 * juntos en un mismo SKU y un SKU agotado no cuenta: el listado no ofrece lo que no se puede
 * comprar. La marca es exacta. Con rango, un producto sin precio no entra.
 */
export function filtrarProductos(
  productos: readonly ProductoCatalogo[],
  filtros: Filtros,
): ProductoCatalogo[] {
  const hayRango = filtros.desde !== undefined || filtros.hasta !== undefined;
  return productos.filter((producto) => {
    if (filtros.marca !== undefined && producto.marca !== filtros.marca) return false;
    if (
      filtros.publico !== undefined &&
      producto.publico !== filtros.publico &&
      producto.publico !== "unisex"
    ) {
      return false;
    }
    if (filtros.talla === undefined && filtros.color === undefined && !hayRango) return true;
    return producto.skus.some(
      (sku) =>
        sku.nivel !== "agotado" &&
        (filtros.talla === undefined || sku.talla.nombre === filtros.talla) &&
        (filtros.color === undefined || sku.color.nombre === filtros.color) &&
        (!hayRango || enRango(sku.precio, filtros)),
    );
  });
}

/** Por precio se usa el «desde» de la tarjeta; sin precio va al final en ambos sentidos. */
export function ordenarProductos(
  productos: readonly ProductoCatalogo[],
  orden: Orden | undefined,
): ProductoCatalogo[] {
  const copia = [...productos];
  if (orden === "nombre") {
    copia.sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  } else if (orden === "precio-menor" || orden === "precio-mayor") {
    const signo = orden === "precio-menor" ? 1 : -1;
    const precios = new Map(copia.map((p) => [p, precioDesde(p)]));
    copia.sort((a, b) => {
      const pa = precios.get(a) ?? null;
      const pb = precios.get(b) ?? null;
      if (pa === null || pb === null) return pa === pb ? 0 : pa === null ? 1 : -1;
      return pa.esIgual(pb) ? 0 : pa.esMayorQue(pb) ? signo : -signo;
    });
  }
  return copia;
}

export type OpcionesDeFiltro = {
  tallas: string[];
  colores: Color[];
  marcas: string[];
  publicos: PublicoFiltrable[];
  hayPrecios: boolean;
};

/** Las opciones salen de los productos del listado, sin repetir y en orden de aparición. */
export function opcionesDeFiltro(productos: readonly ProductoCatalogo[]): OpcionesDeFiltro {
  const tallas = new Set<string>();
  const colores = new Map<string, Color>();
  const marcas = new Set<string>();
  const publicos = new Set<Publico>();
  let hayPrecios = false;
  for (const producto of productos) {
    if (producto.marca !== null) marcas.add(producto.marca);
    publicos.add(producto.publico);
    hayPrecios ||= producto.skus.some((sku) => sku.precio !== null);
    const propios = new Set<string>();
    for (const sku of producto.skus) {
      propios.add(sku.color.nombre);
      if (!colores.has(sku.color.nombre)) colores.set(sku.color.nombre, sku.color);
    }
    // Las tallas de cada producto van en su orden: el calzado, la ropa y las pelotas no se mezclan.
    for (const color of colores.keys()) {
      if (!propios.has(color)) continue;
      for (const talla of tallasDe(producto, color)) tallas.add(talla.nombre);
    }
  }
  return {
    tallas: [...tallas],
    colores: [...colores.values()],
    marcas: [...marcas],
    publicos: PUBLICOS_FILTRABLES.filter((p) => publicos.has(p)),
    hayPrecios,
  };
}

/** Elegir una opción nueva la aplica; volver a elegir la misma la quita. */
export function conFiltro(filtros: Filtros, clave: ClaveFiltro, valor: string): Filtros {
  const { [clave]: actual, ...resto } = filtros;
  return actual === valor ? resto : { ...resto, [clave]: valor };
}

export function conPublico(filtros: Filtros, publico: PublicoFiltrable): Filtros {
  const { publico: actual, ...resto } = filtros;
  return actual === publico ? resto : { ...resto, publico };
}

/** Ruta con los filtros en la URL; el orden por defecto y la primera página no se escriben. */
export function hrefListadoEn(ruta: string, filtros: Filtros, pagina = 1): string {
  const consulta = new URLSearchParams();
  if (filtros.publico) consulta.set("publico", filtros.publico);
  if (filtros.talla) consulta.set("talla", filtros.talla);
  if (filtros.color) consulta.set("color", filtros.color);
  if (filtros.marca) consulta.set("marca", filtros.marca);
  if (filtros.desde !== undefined) consulta.set("desde", String(filtros.desde));
  if (filtros.hasta !== undefined) consulta.set("hasta", String(filtros.hasta));
  if (filtros.orden && filtros.orden !== ORDEN_POR_DEFECTO) consulta.set("orden", filtros.orden);
  if (pagina > 1) consulta.set("pagina", String(pagina));
  const texto = consulta.toString();
  return texto ? `${ruta}?${texto}` : ruta;
}

export function hrefListado(deporte: DeporteSlug, filtros: Filtros): string {
  return hrefListadoEn(`/deportes/${deporte}`, filtros);
}
