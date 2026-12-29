import type { Metadata } from "next";
import Link from "next/link";
import { catalogoActual } from "@/catalogo/actual";
import { buscarProducto } from "@/catalogo/catalogo";
import { aTarjeta } from "@/catalogo/tarjeta";
import { MarcoPagina } from "@/componentes/MarcoPagina";
import { TarjetaProducto } from "@/componentes/portada/TarjetaProducto";
import { favoritosActuales } from "@/favoritos/servidor";

// La lista es de cada persona: nunca se indexa.
export const metadata: Metadata = {
  title: "Favoritos",
  robots: { index: false, follow: false },
};

export default async function PaginaFavoritos() {
  const catalogo = await catalogoActual();
  // Uno retirado del catálogo no se muestra; si vuelve, aparece otra vez.
  const productos = (await favoritosActuales()).flatMap((c) => buscarProducto(catalogo, c) ?? []);
  return (
    <MarcoPagina>
      <div className="mx-auto max-w-7xl px-4 py-6 text-aspire-noche sm:px-8 lg:px-14 lg:py-10">
        <h1 className="mb-2 font-display text-4xl font-bold text-aspire-azul sm:text-5xl">
          Favoritos
        </h1>
        <p role="status" className="mb-6 text-base text-noche-4">
          {productos.length === 0
            ? "Aún no guardas productos."
            : `${productos.length} ${productos.length === 1 ? "producto guardado" : "productos guardados"}`}
        </p>
        {productos.length === 0 ? (
          <div className="flex flex-col items-start gap-4 rounded-xl bg-aspire-lavanda p-6">
            <p>Toca el corazón de un producto para encontrarlo aquí después.</p>
            <Link
              href="/productos"
              prefetch={false}
              className="font-bold text-aspire-indigo underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Ver productos
            </Link>
          </div>
        ) : (
          <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-6 lg:grid-cols-4">
            {productos.map((producto) => (
              <li key={producto.codigo}>
                <TarjetaProducto producto={aTarjeta(producto)} />
                {producto.skus.every((sku) => sku.nivel === "agotado") ? (
                  <p className="mt-1.5 text-sm font-bold">Agotado</p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </MarcoPagina>
  );
}
