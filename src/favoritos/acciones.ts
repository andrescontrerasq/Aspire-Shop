"use server";

import { cookies } from "next/headers";
import { z } from "zod";
import { catalogoActual } from "@/catalogo/actual";
import { buscarProducto } from "@/catalogo/catalogo";
import {
  MAX_FAVORITOS,
  NOMBRE_COOKIE_FAVORITOS,
  OPCIONES_COOKIE_FAVORITOS,
  agregarFavorito,
  codigoFavorito,
  leerFavoritos,
} from "./lista";

export type EstadoFavorito = { aviso: string | null };

const entrada = z.object({ codigo: codigoFavorito, accion: z.enum(["guardar", "quitar"]) });

/** Dice qué hacer (guardar o quitar), no «cambiar»: repetir la solicitud no deshace nada. */
export async function cambiarFavorito(
  _anterior: EstadoFavorito,
  formData: FormData,
): Promise<EstadoFavorito> {
  const datos = entrada.safeParse(Object.fromEntries(formData));
  if (!datos.success) return { aviso: "Vuelve a cargar la página." };
  const { codigo, accion } = datos.data;
  const jar = await cookies();
  const favoritos = leerFavoritos(jar.get(NOMBRE_COOKIE_FAVORITOS)?.value);
  let nuevos: string[] | null;
  if (accion === "quitar") nuevos = favoritos.filter((f) => f !== codigo);
  else {
    const catalogo = await catalogoActual().catch(() => null);
    if (!catalogo) return { aviso: "No pudimos guardarlo. Inténtalo de nuevo." };
    if (!buscarProducto(catalogo, codigo)) return { aviso: "Este producto ya no está a la venta." };
    nuevos = agregarFavorito(favoritos, codigo, (c) => buscarProducto(catalogo, c) !== undefined);
    if (!nuevos) {
      return { aviso: `Tu lista está llena (máximo ${MAX_FAVORITOS}). Quita alguno primero.` };
    }
  }
  if (nuevos.length === 0) jar.delete(NOMBRE_COOKIE_FAVORITOS);
  else jar.set(NOMBRE_COOKIE_FAVORITOS, JSON.stringify(nuevos), OPCIONES_COOKIE_FAVORITOS);
  return { aviso: null };
}
