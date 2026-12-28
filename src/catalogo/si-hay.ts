import { catalogoActual } from "./actual";
import type { Catalogo } from "./catalogo";

/** Para lo que acompaña a la página (menú, contador): sin base, la página se ve igual. */
export async function catalogoSiHay(): Promise<Catalogo | null> {
  try {
    return await catalogoActual();
  } catch (error) {
    // Solo el nombre: el mensaje puede traer la dirección de la base.
    console.error("[catalogo] sin respuesta:", error instanceof Error ? error.name : "error");
    return null;
  }
}
