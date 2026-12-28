import Link from "next/link";
import { paginar } from "@/catalogo/paginas";
import { aTarjeta } from "@/catalogo/tarjeta";
import type { Deporte, ProductoCatalogo } from "@/catalogo/tipos";
import { Paginacion } from "@/componentes/catalogo/Paginacion";
import { TarjetaProducto } from "@/componentes/portada/TarjetaProducto";
import type { Consulta } from "@/busqueda/normalizar";

// Resultados de la búsqueda. El texto buscado solo se muestra como texto (React lo escapa) y no
// se guarda ni se registra: puede contener datos personales.

const ANILLO = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

function estado(consulta: Consulta, cantidad: number): string {
  if (consulta.estado === "vacia") return "Escribe lo que buscas";
  if (consulta.estado === "larga") return "Tu búsqueda es demasiado larga (máximo 80 caracteres)";
  if (cantidad === 0) return "Sin resultados";
  return cantidad === 1 ? "1 producto" : `${cantidad} productos`;
}

export function ResultadosBusqueda({
  consulta,
  resultados,
  pagina: pedida,
  deportes,
}: {
  consulta: Consulta;
  resultados: readonly ProductoCatalogo[];
  pagina: number;
  deportes: readonly Deporte[];
}) {
  const { visibles, pagina, paginas } = paginar(resultados, pedida);
  const titulo = consulta.estado === "ok" ? `Resultados para «${consulta.texto}»` : "Buscar";

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-8 lg:px-14 lg:py-10">
      <h1 className="mb-2 font-display text-3xl font-bold break-words text-aspire-azul sm:text-4xl">
        {titulo}
      </h1>
      <p role="status" className="mb-8 text-base text-noche-4">
        {estado(consulta, resultados.length)}
      </p>

      {resultados.length > 0 ? (
        <>
          <h2 className="sr-only">Resultados</h2>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-6 lg:grid-cols-4">
            {visibles.map((producto) => (
              <li key={producto.codigo}>
                <TarjetaProducto producto={aTarjeta(producto)} />
              </li>
            ))}
          </ul>
          <Paginacion
            pagina={pagina}
            paginas={paginas}
            href={(n) =>
              `/buscar?${new URLSearchParams({
                q: consulta.estado === "ok" ? consulta.texto : "",
                ...(n > 1 ? { pagina: String(n) } : {}),
              }).toString()}`
            }
          />
        </>
      ) : (
        <div className="flex flex-col items-start gap-4 rounded-xl bg-aspire-lavanda p-6 text-aspire-noche">
          <p>Revisa la ortografía, prueba con menos palabras o elige un deporte:</p>
          <ul className="flex flex-wrap gap-2">
            {deportes.map((deporte) => (
              <li key={deporte.slug}>
                <Link
                  prefetch={false}
                  href={`/deportes/${deporte.slug}`}
                  className={`inline-flex h-11 items-center rounded-full border border-noche-4 bg-white px-4 text-sm font-bold hover:bg-aspire-lavanda ${ANILLO}`}
                >
                  {deporte.nombre}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
