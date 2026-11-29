import type { Metadata } from "next";
import { catalogoActual } from "@/catalogo/actual";

import { PaginaListado } from "@/componentes/catalogo/PaginaListado";

export const metadata: Metadata = {
  title: "Productos",
  description: "Todo el catálogo: zapatillas, ropa y equipos deportivos.",
  // Los filtros no crean páginas distintas para buscadores.
  alternates: { canonical: "/productos" },
};

export default async function PaginaProductos({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const catalogo = await catalogoActual();
  return (
    <PaginaListado
      titulo="Productos"
      ruta="/productos"
      productos={catalogo.productos}
      textoVacio="Pronto tendremos productos."
      searchParams={searchParams}
    />
  );
}
