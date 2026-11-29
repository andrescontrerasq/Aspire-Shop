import { catalogoActual } from "@/catalogo/actual";
import { filtrarProductos, NOMBRE_PUBLICO, type PublicoFiltrable } from "@/catalogo/listado";
import { PaginaListado } from "@/componentes/catalogo/PaginaListado";

// Página de un público (/mujer, /hombre): todos los deportes, con lo unisex incluido. El público
// lo fija la ruta; un `?publico=` en la URL se ignora.

export async function PaginaPublico({
  publico,
  ruta,
  searchParams,
}: {
  publico: PublicoFiltrable;
  ruta: string;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const catalogo = await catalogoActual();
  return (
    <PaginaListado
      titulo={NOMBRE_PUBLICO[publico]}
      ruta={ruta}
      publicoFijo={publico}
      productos={filtrarProductos(catalogo.productos, { publico })}
      textoVacio={`Pronto tendremos productos para ${NOMBRE_PUBLICO[publico].toLowerCase()}.`}
      searchParams={searchParams}
    />
  );
}
