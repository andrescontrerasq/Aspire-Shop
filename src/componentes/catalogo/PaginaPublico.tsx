import { catalogoActual } from "@/catalogo/actual";
import {
  filtrarProductos,
  leerFiltros,
  NOMBRE_PUBLICO,
  type PublicoFiltrable,
} from "@/catalogo/listado";
import { ListadoProductos } from "@/componentes/catalogo/ListadoProductos";
import { MarcoPagina } from "@/componentes/MarcoPagina";

// Página de un público (/mujer, /hombre): todos los deportes, con lo unisex incluido. El público
// lo fija la ruta; un `?publico=` en la URL se ignora.

type Entrada = Record<string, string | string[] | undefined>;

export async function PaginaPublico({
  publico,
  ruta,
  searchParams,
}: {
  publico: PublicoFiltrable;
  ruta: string;
  searchParams: Promise<Entrada>;
}) {
  const catalogo = await catalogoActual();
  return (
    <MarcoPagina>
      <ListadoProductos
        titulo={NOMBRE_PUBLICO[publico]}
        ruta={ruta}
        publicoFijo={publico}
        productos={filtrarProductos(catalogo.productos, { publico })}
        filtros={{ ...leerFiltros(await searchParams), publico }}
        textoVacio={`Pronto tendremos productos para ${NOMBRE_PUBLICO[publico].toLowerCase()}.`}
      />
    </MarcoPagina>
  );
}
