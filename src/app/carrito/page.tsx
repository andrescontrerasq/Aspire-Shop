import type { Metadata } from "next";
import { cookies } from "next/headers";
import { resolver } from "@/carrito/carrito";
import { buscarSku } from "@/catalogo/catalogo";
import { catalogoActual } from "@/catalogo/actual";
import { NOMBRE_COOKIE, NOMBRE_COOKIE_CUPON, leerCarrito } from "@/carrito/cookie";
import { normalizarCupon } from "@/carrito/cupon";
import { resumenDelCupon } from "@/carrito/cupon-servidor";
import { CarritoVista } from "@/componentes/carrito/CarritoVista";
import { MarcoPagina } from "@/componentes/MarcoPagina";

// El carrito es de cada persona: nunca se indexa.
export const metadata: Metadata = {
  title: "Carrito",
  robots: { index: false, follow: false },
};

export default async function PaginaCarrito({
  searchParams,
}: {
  searchParams: Promise<{ cupon?: string | string[] }>;
}) {
  const catalogo = await catalogoActual();
  const jar = await cookies();
  const carrito = resolver(leerCarrito(jar.get(NOMBRE_COOKIE)?.value), (codigo) =>
    buscarSku(catalogo, codigo),
  );
  const codigoCupon = normalizarCupon(jar.get(NOMBRE_COOKIE_CUPON)?.value);
  const cupon = codigoCupon ? await resumenDelCupon(carrito, codigoCupon) : null;
  return (
    <MarcoPagina>
      <CarritoVista
        carrito={carrito}
        cupon={cupon}
        codigoCupon={codigoCupon}
        codigoInvalido={(await searchParams).cupon === "invalido"}
      />
    </MarcoPagina>
  );
}
