import type { Metadata } from "next";
import Link from "next/link";
import { MarcoPagina } from "@/componentes/MarcoPagina";

// Página 404 con la marca: ofrece volver a la portada, ver todo o buscar. Nunca se indexa.

export const metadata: Metadata = {
  title: "Página no encontrada",
  robots: { index: false, follow: false },
};

const ENLACE =
  "inline-flex h-13 items-center rounded-full px-7 font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

export default function NoEncontrada() {
  return (
    <MarcoPagina>
      <div className="mx-auto flex max-w-3xl flex-col items-start gap-5 px-4 py-16 sm:px-8 lg:py-24">
        <p className="text-sm font-bold text-aspire-indigo">Error 404</p>
        <h1 className="font-display text-4xl font-bold text-aspire-azul sm:text-5xl">
          No encontramos esta página
        </h1>
        <p className="max-w-xl text-lg text-noche-4">
          Puede que el enlace esté mal escrito o que el producto ya no esté a la venta. Prueba con
          estas opciones.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/" className={`${ENLACE} bg-aspire-azul text-white hover:bg-azul-2`}>
            Ir a la portada
          </Link>
          <Link
            href="/productos"
            className={`${ENLACE} border-2 border-aspire-azul text-aspire-azul hover:bg-aspire-lavanda`}
          >
            Ver todos los productos
          </Link>
        </div>
      </div>
    </MarcoPagina>
  );
}
