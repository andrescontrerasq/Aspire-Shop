import type { Metadata } from "next";
import { buscarProductos } from "@/busqueda/buscar";
import { leerConsulta } from "@/busqueda/normalizar";
import { ResultadosBusqueda } from "@/componentes/busqueda/ResultadosBusqueda";
import { MarcoPagina } from "@/componentes/MarcoPagina";

// Búsqueda sobre el catálogo de ejemplo (src/catalogo/ejemplo.ts); en la W2 será sobre la copia
// local que llega por eventos. `q` es entrada externa y se valida (regla 6). El límite de
// solicitudes se aplica en el proxy (src/proxy.ts). Los resultados nunca se indexan.

export const metadata: Metadata = {
  title: "Buscar",
  robots: { index: false, follow: false },
};

export default async function PaginaBuscar({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const consulta = leerConsulta((await searchParams).q);
  const resultados = consulta.estado === "ok" ? buscarProductos(consulta.texto) : [];
  return (
    <MarcoPagina consulta={consulta.estado === "ok" ? consulta.texto : undefined}>
      <ResultadosBusqueda consulta={consulta} resultados={resultados} />
    </MarcoPagina>
  );
}
