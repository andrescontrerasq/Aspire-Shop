import type { Dinero } from "@/dinero/dinero";

// Vista del catálogo para las páginas de la tienda. Sigue la forma del evento `producto` del ERP
// (spec tienda.md, 4.1) pero NO es el contrato: en la W2 se llena desde la copia local que llega
// por eventos. Nunca trae cantidades, costos ni márgenes (spec 4.6 y regla de oro 4).

export type NivelDisponibilidad = "disponible" | "ultimas" | "agotado";

export type DeporteId = "running" | "futbol" | "training" | "voley";

export type Color = { nombre: string; hex: string };
export type Talla = { nombre: string; orden: number };

export type Sku = {
  codigo: string;
  talla: Talla;
  color: Color;
  /** Precio con IGV desde 1 unidad. Solo lo pone el ERP; sin él se muestra «Precio por confirmar». */
  precio: Dinero | null;
  nivel: NivelDisponibilidad;
};

export type ProductoCatalogo = {
  codigo: string;
  nombre: string;
  descripcion: string;
  marca: string;
  deporte: DeporteId;
  etiqueta: "nuevo" | "oferta" | null;
  skus: readonly Sku[];
};
