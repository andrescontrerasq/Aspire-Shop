import { NOMBRES_DEPORTE, PRODUCTOS_CATALOGO } from "@/catalogo/ejemplo";
import { coloresDe, precioDesde, textoColores } from "@/catalogo/producto";
import type { ProductoCatalogo } from "@/catalogo/tipos";
import type { Dinero } from "@/dinero/dinero";

// DATOS DE EJEMPLO para la maqueta de la portada. No vienen del ERP ni son el catálogo real:
// en la W2 se reemplazan por la copia local que llega por eventos. Sin precios: los pone el ERP.

export type Deporte = { nombre: string; ruta: string; fondo: string };

export type ProductoDestacado = {
  codigo: string;
  nombre: string;
  detalle: string;
  precio: Dinero | null;
  etiqueta: "nuevo" | "oferta" | null;
};

export function aTarjeta(producto: ProductoCatalogo): ProductoDestacado {
  return {
    codigo: producto.codigo,
    nombre: producto.nombre,
    detalle: `${NOMBRES_DEPORTE[producto.deporte]} · ${textoColores(coloresDe(producto).length)}`,
    precio: precioDesde(producto),
    etiqueta: producto.etiqueta,
  };
}

export const ENLACES_MENU = [
  { nombre: "Running", ruta: "/deportes/running" },
  { nombre: "Fútbol", ruta: "/deportes/futbol" },
  { nombre: "Training", ruta: "/deportes/training" },
  { nombre: "Mujer", ruta: "/mujer" },
  { nombre: "Hombre", ruta: "/hombre" },
  { nombre: "Ofertas", ruta: "/ofertas" },
] as const;

export const DEPORTES_EJEMPLO: readonly Deporte[] = [
  { nombre: "Running", ruta: "/deportes/running", fondo: "bg-azul-1" },
  { nombre: "Fútbol", ruta: "/deportes/futbol", fondo: "bg-azul-2" },
  { nombre: "Training", ruta: "/deportes/training", fondo: "bg-aspire-indigo" },
  { nombre: "Vóley", ruta: "/deportes/voley", fondo: "bg-aspire-noche" },
];

// Las tarjetas salen del catálogo de ejemplo: una sola fuente para la portada y la ficha.
export const PRODUCTOS_EJEMPLO: readonly ProductoDestacado[] = PRODUCTOS_CATALOGO.map(aTarjeta);
