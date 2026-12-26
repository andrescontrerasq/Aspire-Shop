import type { Metadata } from "next";
import { cookies } from "next/headers";
import { resolver } from "@/carrito/carrito";
import { buscarSku } from "@/catalogo/catalogo";
import { catalogoActual } from "@/catalogo/actual";
import {
  NOMBRE_COOKIE,
  NOMBRE_COOKIE_CUPON,
  NOMBRE_COOKIE_ENTREGA,
  leerCarrito,
} from "@/carrito/cookie";
import { normalizarCupon } from "@/carrito/cupon";
import { resumenDelCupon, resumenDelEnvio } from "@/carrito/consultas-erp";
import { leerEntrega } from "@/carrito/envio";
import { CarritoVista } from "@/componentes/carrito/CarritoVista";
import { MarcoPagina } from "@/componentes/MarcoPagina";
import { entorno } from "@/config/servidor";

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
  const entrega = leerEntrega(jar.get(NOMBRE_COOKIE_ENTREGA)?.value);
  // El envío gratis se mide después del cupón.
  const totalProductos = cupon?.estado === "aplicado" ? cupon.total : carrito.total;
  const envio =
    entrega && carrito.lineas.length > 0 ? await resumenDelEnvio(entrega, totalProductos) : null;
  return (
    <MarcoPagina>
      <CarritoVista
        carrito={carrito}
        cupon={cupon}
        codigoCupon={codigoCupon}
        entrega={entrega}
        envio={envio}
        codigoInvalido={(await searchParams).cupon === "invalido"}
        pedidosActivos={entorno.PEDIDOS_WEB_ACTIVOS}
      />
    </MarcoPagina>
  );
}
