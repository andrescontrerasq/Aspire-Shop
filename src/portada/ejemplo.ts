import type { Dinero } from "@/dinero/dinero";

// DATOS DE EJEMPLO para la maqueta de la portada. No vienen del ERP ni son el catálogo real:
// en la W2 se reemplazan por la copia local que llega por eventos. Sin precios: los pone el ERP.

export type Deporte = { nombre: string; ruta: string; fondo: string };

export type ProductoDestacado = {
  nombre: string;
  detalle: string;
  precio: Dinero | null;
  etiqueta: "nuevo" | "oferta" | null;
};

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

export const PRODUCTOS_EJEMPLO: readonly ProductoDestacado[] = [
  {
    nombre: "Zapatilla de running",
    detalle: "Running · 4 colores",
    precio: null,
    etiqueta: "nuevo",
  },
  { nombre: "Polo dry fit", detalle: "Training · 6 colores", precio: null, etiqueta: null },
  {
    nombre: "Short de entrenamiento",
    detalle: "Running · 3 colores",
    precio: null,
    etiqueta: "oferta",
  },
  { nombre: "Pelota de fútbol", detalle: "Fútbol · talla 5", precio: null, etiqueta: null },
];
