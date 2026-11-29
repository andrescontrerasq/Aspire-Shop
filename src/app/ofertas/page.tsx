import type { Metadata } from "next";
import { catalogoActual } from "@/catalogo/actual";
import { enOferta } from "@/catalogo/secciones";
import { PaginaListado } from "@/componentes/catalogo/PaginaListado";

export const metadata: Metadata = {
  title: "Ofertas",
  description: "Productos deportivos con precio rebajado.",
  // Los filtros no crean páginas distintas para buscadores.
  alternates: { canonical: "/ofertas" },
};

export default async function PaginaOfertas({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const catalogo = await catalogoActual();
  return (
    <PaginaListado
      titulo="Ofertas"
      ruta="/ofertas"
      productos={enOferta(catalogo.productos)}
      textoVacio="Por ahora no hay ofertas. Vuelve pronto."
      searchParams={searchParams}
    />
  );
}
