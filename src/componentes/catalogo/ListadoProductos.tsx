import Link from "next/link";
import {
  NOMBRE_PUBLICO,
  ORDEN_POR_DEFECTO,
  conFiltro,
  conPublico,
  filtrarProductos,
  hrefListadoEn,
  opcionesDeFiltro,
  ordenarProductos,
  type ClaveFiltro,
  type Filtros,
  type OpcionesDeFiltro,
  type Orden,
  type PublicoFiltrable,
} from "@/catalogo/listado";
import { paginar } from "@/catalogo/paginas";
import { aTarjeta } from "@/catalogo/tarjeta";
import type { ProductoCatalogo } from "@/catalogo/tipos";
import { Paginacion } from "@/componentes/catalogo/Paginacion";
import { TarjetaProducto } from "@/componentes/portada/TarjetaProducto";

// Listado de productos (por deporte o por público). Los filtros son enlaces con parámetros de la
// URL: funcionan sin JavaScript, se pueden compartir y el HTML sale del servidor. Elegir una
// opción la aplica; volver a elegirla la quita. El rango de precio es un formulario GET. En móvil
// el panel es plegable; el escritorio lo muestra abierto. Si la página ya es de un público
// (`publicoFijo`), ese filtro no se ofrece ni se escribe en la URL.

const ANILLO = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const CHIP =
  "inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-full border px-4 text-sm font-bold";
const CAMPO =
  "h-11 w-28 rounded-full border border-noche-4 px-4 text-sm text-aspire-noche focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

const ORDENES_VISIBLES: readonly { orden: Orden; texto: string; soloConPrecios?: true }[] = [
  { orden: "destacados", texto: "Destacados" },
  { orden: "nombre", texto: "A–Z" },
  { orden: "precio-menor", texto: "Precio: menor a mayor", soloConPrecios: true },
  { orden: "precio-mayor", texto: "Precio: mayor a menor", soloConPrecios: true },
];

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
    <div role="group" aria-label={titulo} className="flex flex-col gap-2">
      <p aria-hidden="true" className="text-sm font-bold text-aspire-noche">
        {titulo}
      </p>
      <ul className="flex flex-wrap gap-2">{children}</ul>
    </div>
  );
}

/** Los filtros que el panel arrastra en la URL; el público de la página no se escribe. */
function sinPublicoFijo(filtros: Filtros, publicoFijo: PublicoFiltrable | undefined): Filtros {
  if (!publicoFijo) return filtros;
  const { publico: _omitido, ...resto } = filtros;
  return resto;
}

function PanelFiltros({
  ruta,
  idBase,
  publicoFijo,
  opciones,
  filtros,
}: {
  ruta: string;
  /** Distingue los ids del panel móvil y del de escritorio, que conviven en el HTML. */
  idBase: string;
  publicoFijo: PublicoFiltrable | undefined;
  opciones: OpcionesDeFiltro;
  filtros: Filtros;
}) {
  const href = (f: Filtros) => hrefListadoEn(ruta, sinPublicoFijo(f, publicoFijo));
  const alternar = (clave: ClaveFiltro, valor: string) => href(conFiltro(filtros, clave, valor));
  const hayFiltros = hayFiltrosActivos(filtros, publicoFijo);
  const arrastrados = sinPublicoFijo(filtros, publicoFijo);

  return (
    <div className="flex flex-col gap-5">
      {!publicoFijo && opciones.publicos.length > 0 ? (
        <Grupo titulo="Para">
          {opciones.publicos.map((publico) => (
            <li key={publico}>
              <Chip href={href(conPublico(filtros, publico))} elegido={filtros.publico === publico}>
                {NOMBRE_PUBLICO[publico]}
              </Chip>
            </li>
          ))}
        </Grupo>
      ) : null}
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
      {opciones.hayPrecios ? (
        <form method="get" action={ruta} aria-label="Precio" className="flex flex-col gap-2">
          <p className="text-sm font-bold text-aspire-noche">Precio (S/)</p>
          {/* El resto de filtros viaja en campos ocultos para no perderse al aplicar el rango. */}
          {Object.entries(arrastrados)
            .filter(([clave]) => clave !== "desde" && clave !== "hasta")
            .map(([clave, valor]) => (
              <input key={clave} type="hidden" name={clave} value={String(valor)} />
            ))}
          <div className="flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor={`desde-${idBase}`}>
              Precio desde, en soles
            </label>
            <input
              id={`desde-${idBase}`}
              name="desde"
              type="number"
              inputMode="numeric"
              min={0}
              max={999999}
              step={1}
              placeholder="Desde"
              defaultValue={filtros.desde}
              className={CAMPO}
            />
            <label className="sr-only" htmlFor={`hasta-${idBase}`}>
              Precio hasta, en soles
            </label>
            <input
              id={`hasta-${idBase}`}
              name="hasta"
              type="number"
              inputMode="numeric"
              min={0}
              max={999999}
              step={1}
              placeholder="Hasta"
              defaultValue={filtros.hasta}
              className={CAMPO}
            />
            <button
              type="submit"
              className={`${CHIP} border-aspire-azul bg-aspire-azul text-white ${ANILLO}`}
            >
              Aplicar
            </button>
          </div>
        </form>
      ) : null}
      <Grupo titulo="Ordenar">
        {ORDENES_VISIBLES.filter((o) => !o.soloConPrecios || opciones.hayPrecios).map((o) => (
          <li key={o.orden}>
            <Chip
              href={href({ ...filtros, orden: o.orden })}
              elegido={(filtros.orden ?? ORDEN_POR_DEFECTO) === o.orden}
            >
              {o.texto}
            </Chip>
          </li>
        ))}
      </Grupo>
      {hayFiltros ? <QuitarFiltros href={quitarFiltros(ruta, filtros)} /> : null}
    </div>
  );
}

function hayFiltrosActivos(filtros: Filtros, publicoFijo: PublicoFiltrable | undefined): boolean {
  return contarActivos(filtros, publicoFijo) > 0;
}

function contarActivos(filtros: Filtros, publicoFijo: PublicoFiltrable | undefined): number {
  return [
    filtros.talla,
    filtros.color,
    filtros.marca,
    publicoFijo ? undefined : filtros.publico,
    filtros.desde,
    filtros.hasta,
  ].filter((valor) => valor !== undefined && valor !== "").length;
}

/** Quitar filtros conserva solo el orden elegido. */
function quitarFiltros(ruta: string, filtros: Filtros): string {
  return hrefListadoEn(ruta, filtros.orden ? { orden: filtros.orden } : {});
}

function QuitarFiltros({ href }: { href: string }) {
  return (
    <Link
      replace
      scroll={false}
      prefetch={false}
      href={href}
      className={`self-start text-sm font-bold text-aspire-indigo underline underline-offset-4 ${ANILLO}`}
    >
      Quitar filtros
    </Link>
  );
}

export function ListadoProductos({
  titulo,
  ruta,
  publicoFijo,
  productos,
  filtros,
  pagina: pedida,
  textoVacio,
}: {
  titulo: string;
  /** Ruta de la página, sin parámetros (`/deportes/running`, `/mujer`). */
  ruta: string;
  publicoFijo?: PublicoFiltrable;
  productos: readonly ProductoCatalogo[];
  filtros: Filtros;
  /** La de la URL; una que no existe muestra la última. */
  pagina: number;
  textoVacio: string;
}) {
  const encontrados = ordenarProductos(filtrarProductos(productos, filtros), filtros.orden);
  const { visibles, pagina, paginas } = paginar(encontrados, pedida);
  const opciones = opcionesDeFiltro(productos);
  const activos = contarActivos(filtros, publicoFijo);
  const cantidad =
    encontrados.length === 0
      ? "Sin resultados"
      : encontrados.length === 1
        ? "1 producto"
        : `${encontrados.length} productos`;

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
            {titulo}
          </li>
        </ol>
      </nav>

      <h1 className="mb-2 font-display text-4xl font-bold text-aspire-azul sm:text-5xl">
        {titulo}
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
              <PanelFiltros
                ruta={ruta}
                idBase="movil"
                publicoFijo={publicoFijo}
                opciones={opciones}
                filtros={filtros}
              />
            </div>
          </details>
          <div className="hidden lg:block">
            <PanelFiltros
              ruta={ruta}
              idBase="escritorio"
              publicoFijo={publicoFijo}
              opciones={opciones}
              filtros={filtros}
            />
          </div>
        </aside>

        <section aria-label="Productos">
          <h2 className="sr-only">Productos</h2>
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
                {productos.length === 0 ? textoVacio : "Prueba con otra combinación de filtros."}
              </p>
              {activos > 0 ? <QuitarFiltros href={quitarFiltros(ruta, filtros)} /> : null}
              {ruta !== "/productos" ? (
                <Link
                  href="/productos"
                  className={`text-sm font-bold text-aspire-azul underline underline-offset-4 ${ANILLO}`}
                >
                  Ver todos los productos
                </Link>
              ) : null}
            </div>
          )}
          <Paginacion
            pagina={pagina}
            paginas={paginas}
            href={(n) => hrefListadoEn(ruta, sinPublicoFijo(filtros, publicoFijo), n)}
          />
        </section>
      </div>
    </div>
  );
}
