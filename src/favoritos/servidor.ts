import { cookies } from "next/headers";
import { cache } from "react";
import { NOMBRE_COOKIE_FAVORITOS, leerFavoritos } from "./lista";

/** Los favoritos de quien visita. Una sola lectura aunque la página tenga muchas tarjetas. */
export const favoritosActuales = cache(async (): Promise<readonly string[]> =>
  leerFavoritos((await cookies()).get(NOMBRE_COOKIE_FAVORITOS)?.value),
);
