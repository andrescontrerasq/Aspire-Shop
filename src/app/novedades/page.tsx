import type { Metadata } from "next";
import { catalogoActual } from "@/catalogo/actual";
import { novedades } from "@/catalogo/secciones";
import { PaginaListado } from "@/componentes/catalogo/PaginaListado";

export const metadata: Metadata = {
  title: "Novedades",
  description: "Los productos deportivos que acaban de llegar.",
  // Los filtros no crean páginas distintas para buscadores.
  alternates: { canonical: "/novedades" },
};

export default async function PaginaNovedades({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const catalogo = await catalogoActual();
  return (
    <PaginaListado
      titulo="Novedades"
      ruta="/novedades"
      productos={novedades(catalogo.productos)}
      textoVacio="Por ahora no hay novedades. Vuelve pronto."
      searchParams={searchParams}
    />
  );
}
