"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { catalogoActual } from "@/catalogo/actual";
import { buscarProducto } from "@/catalogo/catalogo";
import { obtenerSesion } from "@/cuentas/sesion";
import { baseDeDatos } from "@/db/servidor";
import { guardarFavoritos, quitarFavorito } from "./cuenta";
import { MAX_FAVORITOS, agregarFavorito, codigoFavorito } from "./lista";
import { escribirFavoritosDelNavegador, favoritosDelNavegador } from "./servidor";

export type EstadoFavorito = { aviso: string | null };

const entrada = z.object({ codigo: codigoFavorito, accion: z.enum(["guardar", "quitar"]) });

async function quitar(codigo: string): Promise<void> {
  const cliente = await obtenerSesion();
  if (cliente) return quitarFavorito(baseDeDatos(), cliente.id, codigo);
  const guardados = await favoritosDelNavegador();
  await escribirFavoritosDelNavegador(guardados.filter((f) => f !== codigo));
}

async function guardar(codigo: string): Promise<string | null> {
  const catalogo = await catalogoActual();
  const enVenta = (c: string) => buscarProducto(catalogo, c) !== undefined;
  if (!enVenta(codigo)) return "Este producto ya no está a la venta.";

  const cliente = await obtenerSesion();
  let cupo: boolean;
  if (cliente) {
    cupo = (await guardarFavoritos(baseDeDatos(), cliente.id, [codigo], enVenta)).length === 0;
  } else {
    const nuevos = agregarFavorito(await favoritosDelNavegador(), codigo, enVenta);
    if (nuevos) await escribirFavoritosDelNavegador(nuevos);
    cupo = nuevos !== null;
  }
  return cupo ? null : `Tu lista está llena (máximo ${MAX_FAVORITOS}). Quita alguno primero.`;
}

/** Dice qué hacer (guardar o quitar), no «cambiar»: repetir la solicitud no deshace nada. */
export async function cambiarFavorito(
  _anterior: EstadoFavorito,
  formData: FormData,
): Promise<EstadoFavorito> {
  const datos = entrada.safeParse(Object.fromEntries(formData));
  if (!datos.success) return { aviso: "Vuelve a cargar la página." };
  const { codigo, accion } = datos.data;
  let aviso: string | null = null;
  try {
    if (accion === "quitar") await quitar(codigo);
    else aviso = await guardar(codigo);
  } catch {
    return { aviso: "No pudimos guardar el cambio. Inténtalo de nuevo." };
  }
  // Con cuenta no cambia ninguna cookie: sin esto, los corazones seguirían como antes.
  revalidatePath("/", "layout");
  return { aviso };
}
