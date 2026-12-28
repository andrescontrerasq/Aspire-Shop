import { leerFiltros, type PublicoFiltrable } from "@/catalogo/listado";
import { leerPagina } from "@/catalogo/paginas";
import type { ProductoCatalogo } from "@/catalogo/tipos";
import { ListadoProductos } from "@/componentes/catalogo/ListadoProductos";
import { MarcoPagina } from "@/componentes/MarcoPagina";

// Página de listado con los filtros de la URL (validados, regla 6). La usan las páginas que no
// son un deporte: /productos, /ofertas, /novedades, /mujer y /hombre.

type Entrada = Record<string, string | string[] | undefined>;

export async function PaginaListado({
  titulo,
  ruta,
  productos,
  textoVacio,
  publicoFijo,
  searchParams,
}: {
  titulo: string;
  ruta: string;
  productos: readonly ProductoCatalogo[];
  textoVacio: string;
  publicoFijo?: PublicoFiltrable;
  searchParams: Promise<Entrada>;
}) {
  const parametros = await searchParams;
  const filtros = leerFiltros(parametros);
  return (
    <MarcoPagina>
      <ListadoProductos
        titulo={titulo}
        ruta={ruta}
        {...(publicoFijo ? { publicoFijo } : {})}
        productos={productos}
        filtros={publicoFijo ? { ...filtros, publico: publicoFijo } : filtros}
        pagina={leerPagina(parametros)}
        textoVacio={textoVacio}
      />
    </MarcoPagina>
  );
}
