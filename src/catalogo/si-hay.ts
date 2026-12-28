import { catalogoActual } from "./actual";
import type { Catalogo } from "./catalogo";

/** Para lo que acompaña a la página (menú, contador): sin base, la página se ve igual. */
export async function catalogoSiHay(): Promise<Catalogo | null> {
  try {
    return await catalogoActual();
  } catch {
    // La lectura fallida ya se reportó en `actual.ts`.
    return null;
  }
}
