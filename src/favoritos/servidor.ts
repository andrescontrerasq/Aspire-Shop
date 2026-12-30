import { cookies } from "next/headers";
import { cache } from "react";
import { catalogoActual } from "@/catalogo/actual";
import { buscarProducto } from "@/catalogo/catalogo";
import { obtenerSesion } from "@/cuentas/sesion";
import { baseDeDatos } from "@/db/servidor";
import { guardarFavoritos, listarFavoritos } from "./cuenta";
import { NOMBRE_COOKIE_FAVORITOS, OPCIONES_COOKIE_FAVORITOS, leerFavoritos } from "./lista";

// Con sesión, los favoritos son los de la cuenta; sin ella, los de la cookie del navegador.

export async function favoritosDelNavegador(): Promise<string[]> {
  return leerFavoritos((await cookies()).get(NOMBRE_COOKIE_FAVORITOS)?.value);
}

export async function escribirFavoritosDelNavegador(codigos: readonly string[]): Promise<void> {
  const jar = await cookies();
  if (codigos.length === 0) jar.delete(NOMBRE_COOKIE_FAVORITOS);
  else jar.set(NOMBRE_COOKIE_FAVORITOS, JSON.stringify(codigos), OPCIONES_COOKIE_FAVORITOS);
}

/** Los favoritos de quien visita. Una sola lectura aunque la página tenga muchas tarjetas. */
export const favoritosActuales = cache(async (): Promise<readonly string[]> => {
  const cliente = await obtenerSesion();
  return cliente ? listarFavoritos(baseDeDatos(), cliente.id) : favoritosDelNavegador();
});

/**
 * Al ingresar, lo guardado en el navegador pasa a la cuenta y sale de la cookie: en un equipo
 * compartido no queda a la vista al cerrar sesión. Lo que no entra (la cuenta está llena o el
 * producto está retirado) sigue en el navegador. Si algo falla, el ingreso continúa y se reintenta
 * en el siguiente.
 */
export async function llevarFavoritosALaCuenta(clienteId: string): Promise<void> {
  try {
    const guardados = await favoritosDelNavegador();
    if (guardados.length === 0) return;
    const catalogo = await catalogoActual();
    const enVenta = (codigo: string) => buscarProducto(catalogo, codigo) !== undefined;
    const sobran = new Set(
      await guardarFavoritos(baseDeDatos(), clienteId, guardados.filter(enVenta), enVenta),
    );
    await escribirFavoritosDelNavegador(guardados.filter((c) => sobran.has(c) || !enVenta(c)));
  } catch {
    console.error("[favoritos] No se pudieron llevar a la cuenta al ingresar");
  }
}
