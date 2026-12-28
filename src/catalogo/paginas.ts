import { z } from "zod";

/** Múltiplo de 2, 3 y 4: las filas quedan completas en cualquier pantalla. */
export const PRODUCTOS_POR_PAGINA = 24;

const esquemaPagina = z
  .string()
  .regex(/^[1-9]\d{0,3}$/)
  .transform(Number)
  .catch(1);

/** `?pagina=` es entrada externa (regla 6): lo inválido muestra la primera. */
export const leerPagina = (entrada: Record<string, unknown>): number =>
  esquemaPagina.parse(entrada.pagina);

export function paginar<T>(elementos: readonly T[], pedida: number) {
  const paginas = Math.max(1, Math.ceil(elementos.length / PRODUCTOS_POR_PAGINA));
  const pagina = Math.min(pedida, paginas);
  const desde = (pagina - 1) * PRODUCTOS_POR_PAGINA;
  return { visibles: elementos.slice(desde, desde + PRODUCTOS_POR_PAGINA), pagina, paginas };
}
