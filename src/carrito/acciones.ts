"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { buscarSku } from "@/catalogo/catalogo";
import { catalogoActual } from "@/catalogo/actual";
import { normalizarCupon } from "./cupon";
import { leerEntrega } from "./envio";
import { MAX_POR_LINEA, agregar, cambiarCantidad, quitar, type Carrito } from "./carrito";
import {
  NOMBRE_COOKIE,
  NOMBRE_COOKIE_CUPON,
  NOMBRE_COOKIE_ENTREGA,
  OPCIONES_COOKIE,
  cabeEnCookie,
  leerCarrito,
  serializarCarrito,
} from "./cookie";

// Acciones del servidor del carrito. Son formularios: funcionan sin JavaScript y Next comprueba que
// la solicitud viene del mismo origen. Toda entrada se valida (regla 6); lo inválido no cambia nada.

const esquemaSku = z.object({ sku: z.string().min(1).max(80) });
const esquemaCantidad = esquemaSku.extend({
  cantidad: z.coerce.number().int().min(0).max(MAX_POR_LINEA),
});

async function carritoActual(): Promise<Carrito> {
  return leerCarrito((await cookies()).get(NOMBRE_COOKIE)?.value);
}

async function guardar(carrito: Carrito): Promise<void> {
  const jar = await cookies();
  if (carrito.length === 0) {
    jar.delete(NOMBRE_COOKIE);
    jar.delete(NOMBRE_COOKIE_CUPON);
    jar.delete(NOMBRE_COOKIE_ENTREGA);
  } else jar.set(NOMBRE_COOKIE, serializarCarrito(carrito), OPCIONES_COOKIE);
}

export async function agregarAlCarrito(formData: FormData): Promise<void> {
  const entrada = esquemaSku.safeParse(Object.fromEntries(formData));
  if (entrada.success) {
    const encontrado = buscarSku(await catalogoActual(), entrada.data.sku);
    // Solo se agrega un SKU que existe y no está agotado.
    if (encontrado && encontrado.sku.nivel !== "agotado") {
      const nuevo = agregar(await carritoActual(), entrada.data.sku);
      if (cabeEnCookie(nuevo)) await guardar(nuevo);
    }
  }
  redirect("/carrito");
}

export async function cambiarCantidadDelCarrito(formData: FormData): Promise<void> {
  const entrada = esquemaCantidad.safeParse(Object.fromEntries(formData));
  if (entrada.success) {
    await guardar(cambiarCantidad(await carritoActual(), entrada.data.sku, entrada.data.cantidad));
  }
  redirect("/carrito");
}

export async function quitarDelCarrito(formData: FormData): Promise<void> {
  const entrada = esquemaSku.safeParse(Object.fromEntries(formData));
  if (entrada.success) await guardar(quitar(await carritoActual(), entrada.data.sku));
  redirect("/carrito");
}

export async function aplicarCupon(formData: FormData): Promise<void> {
  const texto = formData.get("cupon");
  const codigo = normalizarCupon(typeof texto === "string" ? texto : undefined);
  if (!codigo) redirect("/carrito?cupon=invalido");
  (await cookies()).set(NOMBRE_COOKIE_CUPON, codigo, OPCIONES_COOKIE);
  redirect("/carrito");
}

export async function quitarCupon(): Promise<void> {
  (await cookies()).delete(NOMBRE_COOKIE_CUPON);
  redirect("/carrito");
}

export async function elegirEntrega(formData: FormData): Promise<void> {
  const valor = formData.get("destino");
  if (typeof valor === "string" && leerEntrega(valor)) {
    (await cookies()).set(NOMBRE_COOKIE_ENTREGA, valor, OPCIONES_COOKIE);
  }
  redirect("/carrito");
}
