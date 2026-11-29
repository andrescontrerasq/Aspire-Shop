import type { Dinero } from "@/dinero/dinero";

// La tienda nunca decide un precio (regla de oro 2): sin precio del ERP no se muestra ninguno.
export function textoPrecio(precio: Dinero | null): string {
  return precio ? precio.formatearSoles() : "Precio por confirmar";
}
