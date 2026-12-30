import Link from "next/link";
import { agregarAlCarrito } from "@/carrito/acciones";
import {
  coloresDe,
  hrefProducto,
  resolverSeleccion,
  tallasDe,
  textoNivel,
  type Seleccion,
} from "@/catalogo/producto";
import type { NivelDisponibilidad, ProductoCatalogo } from "@/catalogo/tipos";
import { aTarjeta } from "@/catalogo/tarjeta";
import { entorno } from "@/config/servidor";
import { contactoDeLaTienda, enlaceWhatsApp } from "@/contacto/contacto";
import { Corazon } from "@/componentes/favoritos/Corazon";
import { FotoProducto } from "./FotoProducto";
import { TarjetaProducto } from "@/componentes/portada/TarjetaProducto";
import { precioDesde } from "@/catalogo/producto";
import { textoPrecio } from "@/portada/precio";

// Ficha de producto. Color y talla se eligen con enlaces (parámetros de la URL): funciona sin
// JavaScript, se puede compartir y el HTML sale del servidor. La disponibilidad es un nivel, nunca
// una cantidad (spec 4.6); el ERP la vuelve a confirmar al comprar.

const ANILLO = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

const CLASE_NIVEL: Record<NivelDisponibilidad, string> = {
  disponible: "bg-aspire-verde text-aspire-noche",
  ultimas: "bg-aspire-lavanda text-aspire-azul",
  agotado: "bg-aspire-noche text-white",
};

export function FichaProducto({
  producto,
  seleccion,
  relacionados = [],
}: {
  producto: ProductoCatalogo;
  seleccion: Seleccion;
  relacionados?: readonly ProductoCatalogo[];
}) {
  const { color, talla, sku } = resolverSeleccion(producto, seleccion);
  const colores = coloresDe(producto);
  const tallas = tallasDe(producto, color.nombre);
  const deporte = producto.deportes[0];
  const { whatsapp } = contactoDeLaTienda(entorno);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-8 lg:px-14 lg:py-10">
      <nav aria-label="Ubicación" className="mb-6 text-sm text-noche-4">
        <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <li>
            <Link href="/" className="underline-offset-4 hover:underline">
              Inicio
            </Link>
          </li>
          {deporte ? (
            <>
              <li aria-hidden="true">/</li>
              <li>
                <Link
                  prefetch={false}
                  href={`/deportes/${deporte.slug}`}
                  className="underline-offset-4 hover:underline"
                >
                  {deporte.nombre}
                </Link>
              </li>
            </>
          ) : null}
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="font-medium text-aspire-noche">
            {producto.nombre}
          </li>
        </ol>
      </nav>

      <div className="grid gap-8 lg:grid-cols-2 lg:gap-14">
        <FotoProducto
          foto={color.foto}
          alt={`${producto.nombre}, color ${color.nombre}`}
          sizes="(min-width: 1024px) 50vw, 100vw"
          prioridad
          className="aspect-[4/3] rounded-xl sm:aspect-square"
          marcador={{
            texto: `Foto de producto · ${color.nombre}`,
            detalle: "Aquí irá la fotografía profesional",
          }}
        />

        <div className="flex flex-col gap-6 text-aspire-noche">
          <header className="flex flex-col gap-2">
            <p className="text-sm text-noche-4">
              {producto.marca ? `${producto.marca} · ` : ""}Código {producto.codigo}
            </p>
            <div className="flex items-start justify-between gap-4">
              <h1 className="font-display text-3xl font-bold text-aspire-azul sm:text-4xl">
                {producto.nombre}
              </h1>
              <Corazon codigo={producto.codigo} nombre={producto.nombre} />
            </div>
            <p
              className={
                (sku?.precio ?? precioDesde(producto))
                  ? "text-2xl font-bold"
                  : "text-base font-medium text-noche-4"
              }
            >
              {textoPrecio(sku?.precio ?? precioDesde(producto))}
              {sku?.precio && sku.precioAnterior ? (
                <>
                  {" "}
                  <span className="sr-only">Antes</span>
                  <s className="text-base font-medium text-noche-4">
                    {sku.precioAnterior.formatearSoles()}
                  </s>
                </>
              ) : null}
            </p>
          </header>

          <div role="group" aria-labelledby="titulo-color" className="flex flex-col gap-3">
            <p id="titulo-color" className="text-sm font-bold">
              Color: <span className="font-medium">{color.nombre}</span>
            </p>
            <ul className="flex flex-wrap gap-3">
              {colores.map((opcion) => {
                const elegido = opcion.nombre === color.nombre;
                return (
                  <li key={opcion.nombre}>
                    <Link
                      replace
                      scroll={false}
                      prefetch={false}
                      href={hrefProducto(producto.codigo, { color: opcion.nombre })}
                      aria-current={elegido ? "true" : undefined}
                      title={opcion.nombre}
                      className={`flex size-11 items-center justify-center rounded-full border-2 ${
                        elegido ? "border-aspire-indigo" : "border-transparent"
                      } ${ANILLO}`}
                    >
                      <span
                        aria-hidden="true"
                        className="size-8 rounded-full border border-noche-4/30"
                        style={{ backgroundColor: opcion.hex }}
                      />
                      <span className="sr-only">{opcion.nombre}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>

          <div role="group" aria-labelledby="titulo-talla" className="flex flex-col gap-3">
            <p id="titulo-talla" className="text-sm font-bold">
              Talla
            </p>
            <ul className="flex flex-wrap gap-2">
              {tallas.map((opcion) => {
                const elegida = opcion.nombre === talla;
                const base =
                  "inline-flex h-11 min-w-11 items-center justify-center rounded-lg border px-3 text-sm font-bold";
                return (
                  <li key={opcion.nombre}>
                    {opcion.nivel === "agotado" ? (
                      <span
                        className={`${base} border-noche-4/30 text-noche-4 line-through decoration-2`}
                      >
                        <span className="sr-only">{opcion.nombre} (agotada)</span>
                        <span aria-hidden="true">{opcion.nombre}</span>
                      </span>
                    ) : (
                      <Link
                        replace
                        scroll={false}
                        prefetch={false}
                        href={hrefProducto(producto.codigo, {
                          color: color.nombre,
                          talla: opcion.nombre,
                        })}
                        aria-current={elegida ? "true" : undefined}
                        className={`${base} ${
                          elegida
                            ? "border-aspire-azul bg-aspire-azul text-white"
                            : "border-noche-4 hover:bg-aspire-lavanda"
                        } ${ANILLO}`}
                      >
                        {opcion.nombre}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
            <p role="status" className="min-h-8 text-sm">
              {sku ? (
                <span
                  className={`inline-block rounded-full px-3 py-1 font-bold ${CLASE_NIVEL[sku.nivel]}`}
                >
                  {textoNivel(sku.nivel)}
                </span>
              ) : (
                <span className="text-noche-4">Elige una talla para ver la disponibilidad</span>
              )}
            </p>
          </div>

          {sku && sku.nivel !== "agotado" ? (
            <form action={agregarAlCarrito}>
              <input type="hidden" name="sku" value={sku.codigo} />
              <button
                type="submit"
                className={`inline-flex h-13 w-full items-center justify-center rounded-full bg-aspire-indigo px-7 font-bold text-white hover:bg-aspire-azul ${ANILLO}`}
              >
                Agregar al carrito
              </button>
            </form>
          ) : (
            <button
              type="button"
              disabled
              className="inline-flex h-13 w-full cursor-not-allowed items-center justify-center rounded-full bg-aspire-indigo/40 px-7 font-bold text-white"
            >
              Agregar al carrito
            </button>
          )}

          {whatsapp ? (
            <a
              href={enlaceWhatsApp(
                whatsapp,
                `Hola, quiero consultar por ${producto.nombre} (código ${producto.codigo}).`,
              )}
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex h-13 items-center justify-center rounded-full bg-aspire-azul px-7 text-center font-bold text-white hover:bg-azul-2 ${ANILLO}`}
            >
              Consultar por WhatsApp
              <span className="sr-only"> (se abre en una pestaña nueva)</span>
            </a>
          ) : (
            /* Sin WHATSAPP_NUMERO el botón queda como marcador, sin enlace. */
            <span className="inline-flex h-13 items-center justify-center rounded-full bg-aspire-azul px-7 text-center font-bold text-white">
              Consultar por WhatsApp [número por definir]
            </span>
          )}

          <section aria-labelledby="titulo-descripcion" className="flex flex-col gap-2">
            <h2 id="titulo-descripcion" className="text-lg font-bold text-aspire-azul">
              Descripción
            </h2>
            <p className="leading-relaxed">{producto.descripcion}</p>
          </section>
        </div>
      </div>

      {relacionados.length > 0 ? (
        <section
          aria-labelledby="titulo-relacionados"
          className="mt-14 border-t border-noche-4/20 pt-10"
        >
          <h2
            id="titulo-relacionados"
            className="mb-6 font-display text-2xl font-bold text-aspire-azul"
          >
            También te puede gustar
          </h2>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-6 lg:grid-cols-4">
            {relacionados.map((otro) => (
              <li key={otro.codigo}>
                <TarjetaProducto producto={aTarjeta(otro)} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
