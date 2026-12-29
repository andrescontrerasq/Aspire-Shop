import { cookies } from "next/headers";
import Link from "next/link";
import { cantidadTotal } from "@/carrito/carrito";
import { NOMBRE_COOKIE, leerCarrito } from "@/carrito/cookie";
import { Logo } from "@/componentes/Logo";
import {
  IconoBuscar,
  IconoCarrito,
  IconoCuenta,
  IconoFavoritos,
  IconoMenu,
} from "@/componentes/iconos";
import { buscarSku } from "@/catalogo/catalogo";
import { catalogoSiHay } from "@/catalogo/si-hay";
import { enlacesDelMenu } from "@/portada/menu";

// El menú sale de los deportes del catálogo del ERP.
// El menú móvil usa <details> para funcionar sin JavaScript y con teclado.

const BOTON_ICONO =
  "size-11 items-center justify-center rounded-full text-aspire-noche hover:bg-aspire-lavanda focus-visible:outline-2 focus-visible:outline-ring";

const ENLACES_PERSONALES = [
  { nombre: "Mi cuenta", ruta: "/cuenta" },
  { nombre: "Favoritos", ruta: "/favoritos" },
];

export async function Cabecera({ consulta }: { consulta?: string }) {
  const catalogo = await catalogoSiHay();
  // Solo se cuenta lo que el carrito muestra: un producto retirado del catálogo no suma.
  const unidades = cantidadTotal(
    leerCarrito((await cookies()).get(NOMBRE_COOKIE)?.value).filter(
      (linea) => !catalogo || buscarSku(catalogo, linea.sku),
    ),
  );
  const enlacesMenu = enlacesDelMenu(catalogo);
  return (
    <header className="relative border-b border-border bg-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3 sm:px-8 xl:h-19 xl:flex-nowrap xl:gap-8 xl:px-14 xl:py-0 lg:px-14">
        <details className="group md:hidden">
          <summary
            className={`${BOTON_ICONO} inline-flex cursor-pointer list-none [&::-webkit-details-marker]:hidden`}
          >
            <IconoMenu />
            <span className="sr-only">Menú</span>
          </summary>
          <nav
            aria-label="Menú"
            className="absolute inset-x-0 top-full z-20 border-b border-border bg-white px-4 py-4 shadow-lg"
          >
            <ul className="flex flex-col">
              {enlacesMenu.map((enlace) => (
                <li key={enlace.ruta}>
                  <Link
                    prefetch={false}
                    href={enlace.ruta}
                    className="block py-3 text-base font-bold text-aspire-noche hover:text-aspire-indigo"
                  >
                    {enlace.nombre}
                  </Link>
                </li>
              ))}
            </ul>
            {/* En celular no caben sus iconos en la fila de arriba. */}
            <ul className="mt-2 flex flex-col border-t border-border pt-2 sm:hidden">
              {ENLACES_PERSONALES.map((enlace) => (
                <li key={enlace.ruta}>
                  <Link
                    prefetch={false}
                    href={enlace.ruta}
                    className="block py-3 text-base font-bold text-aspire-noche hover:text-aspire-indigo"
                  >
                    {enlace.nombre}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </details>

        <Link href="/" aria-label="Aspire, inicio" className="shrink-0">
          <Logo color="azul" ancho={140} />
        </Link>

        <nav aria-label="Principal" className="hidden md:block">
          <ul className="flex gap-5 text-[15px] font-bold xl:gap-7">
            {enlacesMenu.map((enlace) => (
              <li key={enlace.ruta}>
                <Link
                  prefetch={false}
                  href={enlace.ruta}
                  className={
                    enlace.nombre === "Ofertas"
                      ? "text-aspire-indigo hover:text-aspire-azul"
                      : "text-aspire-noche hover:text-aspire-indigo"
                  }
                >
                  {enlace.nombre}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex-1" />

        <form
          role="search"
          action="/buscar"
          className="order-last flex h-11 w-full items-center gap-2 rounded-full bg-aspire-lavanda px-4 text-noche-4 focus-within:outline-2 focus-within:outline-ring xl:order-none xl:w-auto xl:min-w-56"
        >
          <IconoBuscar />
          <label htmlFor="buscar" className="sr-only">
            Buscar
          </label>
          <input
            id="buscar"
            type="search"
            name="q"
            maxLength={80}
            defaultValue={consulta}
            placeholder="Busca zapatillas, polos, pelotas"
            className="w-full bg-transparent text-sm text-aspire-noche outline-none placeholder:text-noche-4"
          />
        </form>

        <div className="flex gap-1">
          <Link
            prefetch={false}
            href="/cuenta"
            aria-label="Mi cuenta"
            className={`${BOTON_ICONO} hidden sm:inline-flex`}
          >
            <IconoCuenta />
          </Link>
          <Link
            prefetch={false}
            href="/favoritos"
            aria-label="Favoritos"
            className={`${BOTON_ICONO} hidden sm:inline-flex`}
          >
            <IconoFavoritos />
          </Link>
          <Link
            href="/carrito"
            aria-label={
              unidades > 0
                ? `Carrito, ${unidades} ${unidades === 1 ? "producto" : "productos"}`
                : "Carrito"
            }
            className={`${BOTON_ICONO} relative inline-flex`}
          >
            <IconoCarrito />
            {unidades > 0 ? (
              <span
                aria-hidden="true"
                className="absolute top-0.5 right-0 inline-flex min-w-5 items-center justify-center rounded-full bg-aspire-azul px-1 text-[11px] font-bold text-white"
              >
                {unidades}
              </span>
            ) : null}
          </Link>
        </div>
      </div>
    </header>
  );
}
