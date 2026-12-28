import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { buscarProducto } from "@/catalogo/catalogo";
import { leerSeleccion } from "@/catalogo/producto";
import { catalogoActual } from "@/catalogo/actual";
import { relacionados } from "@/catalogo/secciones";
import { FichaProducto } from "@/componentes/catalogo/FichaProducto";
import { MarcoPagina } from "@/componentes/MarcoPagina";

// Ficha desde la copia local del catálogo que llega por eventos del ERP. Los parámetros de la URL
// se validan (regla 6).

type Props = {
  params: Promise<{ codigo: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function productoDe(codigoCrudo: string) {
  let codigo: string;
  try {
    codigo = decodeURIComponent(codigoCrudo);
  } catch {
    // Un % mal formado en la URL no es un error del servidor: es un código que no existe.
    return undefined;
  }
  return buscarProducto(await catalogoActual(), codigo);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const producto = await productoDe((await params).codigo);
  if (!producto) return { title: "Producto no encontrado" };
  return {
    title: producto.nombre,
    description: producto.descripcion.slice(0, 160),
    alternates: { canonical: `/producto/${encodeURIComponent(producto.codigo)}` },
  };
}

export default async function PaginaProducto({ params, searchParams }: Props) {
  const producto = await productoDe((await params).codigo);
  if (!producto) notFound();
  const { productos } = await catalogoActual();
  return (
    <MarcoPagina>
      <FichaProducto
        producto={producto}
        seleccion={leerSeleccion(await searchParams)}
        relacionados={relacionados(productos, producto)}
      />
    </MarcoPagina>
  );
}
