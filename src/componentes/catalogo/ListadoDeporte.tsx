import Link from "next/link";
import { NOMBRES_DEPORTE } from "@/catalogo/ejemplo";
import {
  ORDEN_POR_DEFECTO,
  conFiltro,
  filtrarProductos,
  hrefListado,
  opcionesDeFiltro,
  ordenarProductos,
  type ClaveFiltro,
  type Filtros,
} from "@/catalogo/listado";
import type { DeporteId, ProductoCatalogo } from "@/catalogo/tipos";
import { TarjetaProducto } from "@/componentes/portada/TarjetaProducto";
import { aTarjeta } from "@/portada/ejemplo";

// Listado por deporte. Los filtros son enlaces con parámetros de la URL: funcionan sin JavaScript,
// se pueden compartir y el HTML sale del servidor. Elegir una opción la aplica; volver a elegirla
// la quita. En móvil el panel es plegable; el escritorio lo muestra abierto.

const ANILLO = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const CHIP =
  "inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-full border px-4 text-sm font-bold";

function Chip({
  href,
  elegido,
  children,
}: {
  href: string;
  elegido: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      replace
      scroll={false}
      prefetch={false}
      href={href}
      aria-current={elegido ? "true" : undefined}
      className={`${CHIP} ${
        elegido
          ? "border-aspire-azul bg-aspire-azul text-white"
          : "border-noche-4 text-aspire-noche hover:bg-aspire-lavanda"
      } ${ANILLO}`}
    >
      {children}
    </Link>
  );
}

function Grupo({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-bold text-aspire-noche">{titulo}</p>
      <ul aria-label={titulo} role="group" className="flex flex-wrap gap-2">
        {children}
      </ul>
    </div>
  );
}

function PanelFiltros({
  deporte,
  productos,
  filtros,
}: {
  deporte: DeporteId;
  productos: readonly ProductoCatalogo[];
  filtros: Filtros;
}) {
  const opciones = opcionesDeFiltro(productos);
  const alternar = (clave: ClaveFiltro, valor: string) =>
    hrefListado(deporte, conFiltro(filtros, clave, valor));
  const hayFiltros = Boolean(filtros.talla ?? filtros.color ?? filtros.marca);

  return (
    <div className="flex flex-col gap-5">
      {opciones.tallas.length > 0 ? (
        <Grupo titulo="Talla">
          {opciones.tallas.map((talla) => (
            <li key={talla}>
              <Chip href={alternar("talla", talla)} elegido={filtros.talla === talla}>
                {talla}
              </Chip>
            </li>
          ))}
        </Grupo>
      ) : null}
      {opciones.colores.length > 0 ? (
        <Grupo titulo="Color">
          {opciones.colores.map((color) => (
            <li key={color.nombre}>
              <Chip href={alternar("color", color.nombre)} elegido={filtros.color === color.nombre}>
                <span
                  aria-hidden="true"
                  className="size-4 rounded-full border border-noche-4/40"
                  style={{ backgroundColor: color.hex }}
                />
                {color.nombre}
              </Chip>
            </li>
          ))}
        </Grupo>
      ) : null}
      {opciones.marcas.length > 1 ? (
        <Grupo titulo="Marca">
          {opciones.marcas.map((marca) => (
            <li key={marca}>
              <Chip href={alternar("marca", marca)} elegido={filtros.marca === marca}>
                {marca}
              </Chip>
            </li>
          ))}
        </Grupo>
      ) : null}
      <Grupo titulo="Ordenar">
        <li>
          <Chip
            href={hrefListado(deporte, { ...filtros, orden: ORDEN_POR_DEFECTO })}
            elegido={(filtros.orden ?? ORDEN_POR_DEFECTO) === ORDEN_POR_DEFECTO}
          >
            Destacados
          </Chip>
        </li>
        <li>
          <Chip
            href={hrefListado(deporte, { ...filtros, orden: "nombre" })}
            elegido={filtros.orden === "nombre"}
          >
            A–Z
          </Chip>
        </li>
      </Grupo>
      {hayFiltros ? (
        <Link
          replace
          scroll={false}
          prefetch={false}
          href={hrefListado(deporte, filtros.orden ? { orden: filtros.orden } : {})}
          className={`self-start text-sm font-bold text-aspire-indigo underline underline-offset-4 ${ANILLO}`}
        >
          Quitar filtros
        </Link>
      ) : null}
    </div>
  );
}

export function ListadoDeporte({
  deporte,
  productos,
  filtros,
}: {
  deporte: DeporteId;
  productos: readonly ProductoCatalogo[];
  filtros: Filtros;
}) {
  const visibles = ordenarProductos(filtrarProductos(productos, filtros), filtros.orden);
  const activos = [filtros.talla, filtros.color, filtros.marca].filter(Boolean).length;
  const cantidad =
    visibles.length === 0
      ? "Sin resultados"
      : visibles.length === 1
        ? "1 producto"
        : `${visibles.length} productos`;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-8 lg:px-14 lg:py-10">
      <nav aria-label="Ubicación" className="mb-6 text-sm text-noche-4">
        <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <li>
            <Link href="/" className="underline-offset-4 hover:underline">
              Inicio
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="font-medium text-aspire-noche">
            {NOMBRES_DEPORTE[deporte]}
          </li>
        </ol>
      </nav>

      <h1 className="mb-2 font-display text-4xl font-bold text-aspire-azul sm:text-5xl">
        {NOMBRES_DEPORTE[deporte]}
      </h1>
      <p role="status" className="mb-6 text-base text-noche-4">
        {cantidad}
      </p>

      <div className="grid gap-8 lg:grid-cols-[18rem_1fr] lg:gap-12">
        <aside aria-label="Filtros">
          <details open={activos > 0} className="rounded-xl border border-noche-4/30 p-4 lg:hidden">
            <summary className={`cursor-pointer text-base font-bold text-aspire-noche ${ANILLO}`}>
              Filtros{activos > 0 ? ` (${activos})` : ""}
            </summary>
            <div className="mt-4">
              <PanelFiltros deporte={deporte} productos={productos} filtros={filtros} />
            </div>
          </details>
          <div className="hidden lg:block">
            <PanelFiltros deporte={deporte} productos={productos} filtros={filtros} />
          </div>
        </aside>

        <section aria-label="Productos">
          {visibles.length > 0 ? (
            <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-6 xl:grid-cols-3">
              {visibles.map((producto) => (
                <li key={producto.codigo}>
                  <TarjetaProducto
                    producto={aTarjeta(producto)}
                    seleccion={{
                      ...(filtros.color ? { color: filtros.color } : {}),
                      ...(filtros.talla ? { talla: filtros.talla } : {}),
                    }}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <div className="flex flex-col items-start gap-3 rounded-xl bg-aspire-lavanda p-6 text-aspire-noche">
              <p className="text-base">
                {productos.length === 0
                  ? "Pronto tendremos productos de este deporte."
                  : "Prueba con otra combinación de filtros."}
              </p>
              {activos > 0 ? (
                <Link
                  replace
                  scroll={false}
                  prefetch={false}
                  href={hrefListado(deporte, filtros.orden ? { orden: filtros.orden } : {})}
                  className={`text-sm font-bold text-aspire-indigo underline underline-offset-4 ${ANILLO}`}
                >
                  Quitar filtros
                </Link>
              ) : null}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
