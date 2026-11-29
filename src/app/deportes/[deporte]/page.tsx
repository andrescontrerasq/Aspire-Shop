import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NOMBRES_DEPORTE } from "@/catalogo/ejemplo";
import { esDeporte, leerFiltros, productosDeDeporte } from "@/catalogo/listado";
import { ListadoDeporte } from "@/componentes/catalogo/ListadoDeporte";
import { MarcoPagina } from "@/componentes/MarcoPagina";

// Listado con datos de ejemplo (src/catalogo/ejemplo.ts). En la W2 sale de la copia local que llega
// por eventos del ERP. El deporte y los filtros de la URL se validan (regla 6).

type Props = {
  params: Promise<{ deporte: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { deporte } = await params;
  if (!esDeporte(deporte)) return { title: "Deporte no encontrado" };
  return {
    title: NOMBRES_DEPORTE[deporte],
    description: `Productos de ${NOMBRES_DEPORTE[deporte].toLowerCase()}: zapatillas, ropa y equipos.`,
    // Los filtros no crean páginas distintas para buscadores.
    alternates: { canonical: `/deportes/${deporte}` },
  };
}

export default async function PaginaDeporte({ params, searchParams }: Props) {
  const { deporte } = await params;
  if (!esDeporte(deporte)) notFound();
  return (
    <MarcoPagina>
      <ListadoDeporte
        deporte={deporte}
        productos={productosDeDeporte(deporte)}
        filtros={leerFiltros(await searchParams)}
      />
    </MarcoPagina>
  );
}
