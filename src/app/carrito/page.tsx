import type { Metadata } from "next";
import { cookies } from "next/headers";
import { resolver } from "@/carrito/carrito";
import { NOMBRE_COOKIE, leerCarrito } from "@/carrito/cookie";
import { CarritoVista } from "@/componentes/carrito/CarritoVista";
import { MarcoPagina } from "@/componentes/MarcoPagina";

// El carrito es de cada persona: nunca se indexa.
export const metadata: Metadata = {
  title: "Carrito",
  robots: { index: false, follow: false },
};

export default async function PaginaCarrito() {
  const carrito = resolver(leerCarrito((await cookies()).get(NOMBRE_COOKIE)?.value));
  return (
    <MarcoPagina>
      <CarritoVista carrito={carrito} />
    </MarcoPagina>
  );
}
