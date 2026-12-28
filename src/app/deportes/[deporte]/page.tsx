import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { deporteDeSlug, productosDeDeporte } from "@/catalogo/catalogo";
import { leerFiltros } from "@/catalogo/listado";
import { catalogoActual } from "@/catalogo/actual";
import { leerPagina } from "@/catalogo/paginas";
import { ListadoProductos } from "@/componentes/catalogo/ListadoProductos";
import { MarcoPagina } from "@/componentes/MarcoPagina";

// Listado desde la copia local del catálogo que llega por eventos del ERP. El deporte y los
// filtros de la URL se validan (regla 6): un deporte que no existe es un 404.

type Props = {
  params: Promise<{ deporte: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { deporte: slug } = await params;
  const deporte = deporteDeSlug(await catalogoActual(), slug);
  if (!deporte) return { title: "Deporte no encontrado" };
  return {
    title: deporte.nombre,
    description: `Productos de ${deporte.nombre.toLowerCase()}: zapatillas, ropa y equipos.`,
    // Los filtros no crean páginas distintas para buscadores.
    alternates: { canonical: `/deportes/${deporte.slug}` },
  };
}

export default async function PaginaDeporte({ params, searchParams }: Props) {
  const { deporte: slug } = await params;
  const parametros = await searchParams;
  const catalogo = await catalogoActual();
  const deporte = deporteDeSlug(catalogo, slug);
  if (!deporte) notFound();
  return (
    <MarcoPagina>
      <ListadoProductos
        titulo={deporte.nombre}
        ruta={`/deportes/${deporte.slug}`}
        productos={productosDeDeporte(catalogo, deporte.slug)}
        filtros={leerFiltros(parametros)}
        pagina={leerPagina(parametros)}
        textoVacio="Pronto tendremos productos de este deporte."
      />
    </MarcoPagina>
  );
}
