import Link from "next/link";
import { hrefProducto, type Seleccion } from "@/catalogo/producto";
import type { ProductoDestacado } from "@/catalogo/tarjeta";
import { textoPrecio } from "@/portada/precio";
import { Corazon } from "@/componentes/favoritos/Corazon";
import { FotoProducto } from "@/componentes/catalogo/FotoProducto";

const ETIQUETAS = {
  nuevo: { texto: "Nuevo", clase: "bg-aspire-verde text-aspire-noche" },
  oferta: { texto: "Oferta", clase: "bg-aspire-azul text-white" },
} as const;

export function TarjetaProducto({
  producto,
  seleccion = {},
}: {
  producto: ProductoDestacado;
  /** Color y talla con los que se abre la ficha (por ejemplo, los filtros del listado). */
  seleccion?: Seleccion;
}) {
  const etiqueta = producto.etiqueta ? ETIQUETAS[producto.etiqueta] : null;
  return (
    <article className="relative flex flex-col gap-1.5 text-aspire-noche">
      <div className="relative">
        <FotoProducto
          foto={producto.foto}
          alt=""
          sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
          className="aspect-square rounded-xl"
          marcador={{ texto: "Foto de producto" }}
        />
        {etiqueta ? (
          <span
            className={`absolute top-3.5 left-3.5 rounded-full px-3 py-1 text-xs font-bold ${etiqueta.clase}`}
          >
            {etiqueta.texto}
          </span>
        ) : null}
      </div>
      <h3 className="mt-2 text-base font-bold">
        <Link
          prefetch={false}
          href={hrefProducto(producto.codigo, seleccion)}
          className="after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {producto.nombre}
        </Link>
      </h3>
      <p className="text-sm text-noche-4">{producto.detalle}</p>
      <p className={producto.precio ? "text-lg font-bold" : "text-sm font-medium text-noche-4"}>
        {textoPrecio(producto.precio)}
        {producto.precio && producto.precioAnterior ? (
          <>
            {" "}
            <span className="sr-only">Antes</span>
            <s className="text-sm font-medium text-noche-4">
              {producto.precioAnterior.formatearSoles()}
            </s>
          </>
        ) : null}
      </p>
      {/* Encima del enlace, que cubre toda la tarjeta. */}
      <div className="absolute top-2 right-2 z-10">
        <Corazon codigo={producto.codigo} nombre={producto.nombre} />
      </div>
    </article>
  );
}
