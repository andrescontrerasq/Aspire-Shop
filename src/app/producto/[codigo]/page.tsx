import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { buscarProducto } from "@/catalogo/ejemplo";
import { leerSeleccion } from "@/catalogo/producto";
import { FichaProducto } from "@/componentes/catalogo/FichaProducto";
import { MarcoPagina } from "@/componentes/MarcoPagina";

// Ficha con datos de ejemplo (src/catalogo/ejemplo.ts). En la W2 el producto sale de la copia local
// que llega por eventos del ERP. Los parámetros de la URL se validan (regla 6).

type Props = {
  params: Promise<{ codigo: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function productoDe(codigoCrudo: string) {
  try {
    return buscarProducto(decodeURIComponent(codigoCrudo));
  } catch {
    // Un % mal formado en la URL no es un error del servidor: es un código que no existe.
    return undefined;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const producto = productoDe((await params).codigo);
  if (!producto) return { title: "Producto no encontrado" };
  return {
    title: producto.nombre,
    description: producto.descripcion.slice(0, 160),
    alternates: { canonical: `/producto/${encodeURIComponent(producto.codigo)}` },
  };
}

export default async function PaginaProducto({ params, searchParams }: Props) {
  const producto = productoDe((await params).codigo);
  if (!producto) notFound();
  return (
    <MarcoPagina>
      <FichaProducto producto={producto} seleccion={leerSeleccion(await searchParams)} />
    </MarcoPagina>
  );
}
