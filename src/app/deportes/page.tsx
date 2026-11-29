import type { Metadata } from "next";
import Link from "next/link";
import { catalogoActual } from "@/catalogo/actual";
import { MarcoPagina } from "@/componentes/MarcoPagina";
import { TarjetaDeporte } from "@/componentes/portada/CompraPorDeporte";
import { deportesDePortada } from "@/portada/menu";

// Índice de deportes: los que tienen productos a la venta en la copia del catálogo del ERP.

export const metadata: Metadata = {
  title: "Deportes",
  description: "Compra por deporte: zapatillas, ropa y equipos.",
  alternates: { canonical: "/deportes" },
};

export default async function PaginaDeportes() {
  const deportes = deportesDePortada(await catalogoActual());
  return (
    <MarcoPagina>
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-8 lg:px-14 lg:py-10">
        <nav aria-label="Ubicación" className="mb-6 text-sm text-noche-4">
          <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <li>
              <Link href="/" className="underline-offset-4 hover:underline">
                Inicio
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="font-medium text-aspire-noche">
              Deportes
            </li>
          </ol>
        </nav>
        <h1 className="mb-6 font-display text-4xl font-bold text-aspire-azul sm:text-5xl">
          Deportes
        </h1>
        {deportes.length > 0 ? (
          <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {deportes.map((deporte) => (
              <li key={deporte.ruta}>
                <TarjetaDeporte deporte={deporte} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-xl bg-aspire-lavanda p-6 text-base text-aspire-noche">
            Pronto tendremos deportes con productos.
          </p>
        )}
      </div>
    </MarcoPagina>
  );
}
