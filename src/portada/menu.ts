import type { Catalogo } from "@/catalogo/catalogo";

// Menú y secciones de la portada que salen del catálogo del ERP: los deportes que tienen productos.

export type DeportePortada = { nombre: string; ruta: string; fondo: string };

const FONDOS = ["bg-azul-1", "bg-azul-2", "bg-aspire-indigo", "bg-aspire-noche"] as const;

/** Máximo de deportes en el menú principal; el resto se ve en «Compra por deporte». */
const MAX_DEPORTES_EN_MENU = 4;

// «Ofertas» aún no existe como ruta (llega con la etapa de ofertas).
const ENLACES_FIJOS = [
  { nombre: "Mujer", ruta: "/mujer" },
  { nombre: "Hombre", ruta: "/hombre" },
  { nombre: "Ofertas", ruta: "/ofertas" },
] as const;

/** Sin catálogo (la base no responde) quedan los enlaces fijos. */
export function enlacesDelMenu(
  catalogo: Catalogo | null,
): readonly { nombre: string; ruta: string }[] {
  const deportes = (catalogo?.deportes ?? [])
    .slice(0, MAX_DEPORTES_EN_MENU)
    .map((d) => ({ nombre: d.nombre, ruta: `/deportes/${d.slug}` }));
  return [...deportes, ...ENLACES_FIJOS];
}

export function deportesDePortada(catalogo: Catalogo): DeportePortada[] {
  return catalogo.deportes.map((d, i) => ({
    nombre: d.nombre,
    ruta: `/deportes/${d.slug}`,
    fondo: FONDOS[i % FONDOS.length] ?? FONDOS[0],
  }));
}
