import type { Metadata } from "next";
import { buscarProductos } from "@/busqueda/buscar";
import { leerConsulta } from "@/busqueda/normalizar";
import { catalogoActual } from "@/catalogo/actual";
import { leerPagina } from "@/catalogo/paginas";
import { ResultadosBusqueda } from "@/componentes/busqueda/ResultadosBusqueda";
import { MarcoPagina } from "@/componentes/MarcoPagina";

// Búsqueda sobre la copia local del catálogo que llega por eventos del ERP. `q` es entrada externa
// y se valida (regla 6). El límite de solicitudes se aplica en el proxy (src/proxy.ts). Los
// resultados nunca se indexan.

export const metadata: Metadata = {
  title: "Buscar",
  robots: { index: false, follow: false },
};

export default async function PaginaBuscar({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const parametros = await searchParams;
  const consulta = leerConsulta(parametros.q);
  const catalogo = await catalogoActual();
  const resultados =
    consulta.estado === "ok" ? buscarProductos(consulta.texto, catalogo.productos) : [];
  return (
    <MarcoPagina consulta={consulta.estado === "ok" ? consulta.texto : undefined}>
      <ResultadosBusqueda
        consulta={consulta}
        resultados={resultados}
        pagina={leerPagina(parametros)}
        deportes={catalogo.deportes}
      />
    </MarcoPagina>
  );
}
