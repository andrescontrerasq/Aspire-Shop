import { z } from "zod";
import type { Dinero } from "@/dinero/dinero";
import type { Color, NivelDisponibilidad, ProductoCatalogo, Sku, Talla } from "./tipos";

export type TallaConNivel = Talla & { nivel: NivelDisponibilidad };
export type Seleccion = { color?: string; talla?: string };

export function coloresDe(producto: ProductoCatalogo): Color[] {
  const vistos = new Map<string, Color>();
  for (const sku of producto.skus) {
    if (!vistos.has(sku.color.nombre)) vistos.set(sku.color.nombre, sku.color);
  }
  return [...vistos.values()];
}

/** Tallas de un color en el orden del ERP; una talla que no existe en ese color no se lista. */
export function tallasDe(producto: ProductoCatalogo, color: string): TallaConNivel[] {
  return producto.skus
    .filter((sku) => sku.color.nombre === color)
    .map((sku) => ({ ...sku.talla, nivel: sku.nivel }))
    .sort((a, b) => a.orden - b.orden);
}

// Regla 6: los parámetros de la URL se validan. Lo inválido se descarta, no rompe la página.
const parametro = z.string().min(1).max(40).optional().catch(undefined);
const esquemaSeleccion = z.object({ color: parametro, talla: parametro });

export function leerSeleccion(entrada: Record<string, unknown>): Seleccion {
  const { color, talla } = esquemaSeleccion.parse(entrada);
  return { ...(color ? { color } : {}), ...(talla ? { talla } : {}) };
}

export type SeleccionResuelta = {
  color: Color;
  talla: string | null;
  sku: Sku | null;
};

/** Combina lo pedido en la URL con lo que realmente existe: nunca devuelve una opción inventada. */
export function resolverSeleccion(
  producto: ProductoCatalogo,
  seleccion: Seleccion,
): SeleccionResuelta {
  const colores = coloresDe(producto);
  const primero = colores[0];
  if (!primero) throw new Error(`El producto ${producto.codigo} no tiene SKUs`);
  const color = colores.find((c) => c.nombre === seleccion.color) ?? primero;
  const sku =
    producto.skus.find(
      (s) => s.color.nombre === color.nombre && s.talla.nombre === seleccion.talla,
    ) ?? null;
  return { color, talla: sku ? sku.talla.nombre : null, sku };
}

const TEXTO_NIVEL: Record<NivelDisponibilidad, string> = {
  disponible: "Disponible",
  ultimas: "Últimas unidades",
  agotado: "Agotado",
};

export function textoNivel(nivel: NivelDisponibilidad): string {
  return TEXTO_NIVEL[nivel];
}

export function textoColores(cantidad: number): string {
  return cantidad === 1 ? "1 color" : `${cantidad} colores`;
}

/** El menor precio que envió el ERP; sin ninguno, null (nunca se inventa uno). */
export function precioDesde(producto: ProductoCatalogo): Dinero | null {
  let menor: Dinero | null = null;
  for (const { precio } of producto.skus) {
    if (precio && (!menor || menor.esMayorQue(precio))) menor = precio;
  }
  return menor;
}

export function hrefProducto(codigo: string, seleccion: Seleccion): string {
  const base = `/producto/${encodeURIComponent(codigo)}`;
  const consulta = new URLSearchParams();
  if (seleccion.color) consulta.set("color", seleccion.color);
  if (seleccion.talla) consulta.set("talla", seleccion.talla);
  const texto = consulta.toString();
  return texto ? `${base}?${texto}` : base;
}
