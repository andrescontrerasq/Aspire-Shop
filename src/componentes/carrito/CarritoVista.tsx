import Link from "next/link";
import { cambiarCantidadDelCarrito, quitarDelCarrito } from "@/carrito/acciones";
import { MAX_POR_LINEA, type CarritoResuelto, type LineaResuelta } from "@/carrito/carrito";
import type { LineaConCupon, ResumenCupon } from "@/carrito/cupon";
import type { Entrega, ResumenEnvio } from "@/carrito/envio";
import { ResumenCarrito } from "./ResumenCarrito";
import { hrefProducto, textoNivel } from "@/catalogo/producto";
import { FotoProducto } from "@/componentes/catalogo/FotoProducto";
import { textoPrecio } from "@/portada/precio";

// Vista del carrito. Los precios salen del catálogo (copia del ERP) y el ERP los confirma al pagar:
// sin precio, se dice «por confirmar» y nunca se inventa un importe.

const ANILLO = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const BOTON_CANTIDAD =
  "inline-flex size-11 items-center justify-center rounded-full border border-noche-4 text-lg font-bold hover:bg-aspire-lavanda disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent";

function Linea({ linea, conCupon }: { linea: LineaResuelta; conCupon?: LineaConCupon }) {
  const { producto, sku, cantidad, disponible, subtotal } = linea;
  return (
    <li className="flex gap-4 border-b border-noche-4/20 py-5">
      <FotoProducto
        foto={sku.color.foto}
        alt=""
        sizes="128px"
        className="size-24 shrink-0 rounded-xl sm:size-32"
        marcador={{ texto: "Foto" }}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-2 text-aspire-noche">
        <h3 className="text-base font-bold">
          <Link
            prefetch={false}
            href={hrefProducto(producto.codigo, {
              color: sku.color.nombre,
              talla: sku.talla.nombre,
            })}
            className={`underline-offset-4 hover:underline ${ANILLO}`}
          >
            {producto.nombre}
          </Link>
        </h3>
        <p className="text-sm text-noche-4">
          {sku.color.nombre} · Talla {sku.talla.nombre}
        </p>
        <p className="text-sm font-bold">
          {disponible ? (
            <span className="rounded-full bg-aspire-lavanda px-3 py-1 text-aspire-azul">
              {textoNivel(sku.nivel)}
            </span>
          ) : (
            <span className="rounded-full bg-aspire-noche px-3 py-1 text-white">
              Ya no disponible
            </span>
          )}
        </p>
        {conCupon ? (
          <p className="text-sm">
            Subtotal {conCupon.subtotal.formatearSoles()}
            {conCupon.participa ? (
              <span className="font-bold text-aspire-azul">
                {conCupon.descuento.esCero()
                  ? ""
                  : ` · Cupón −${conCupon.descuento.formatearSoles()}`}
              </span>
            ) : (
              <span className="text-noche-4"> · Este producto no participa de la promoción</span>
            )}
          </p>
        ) : (
          <p className="text-sm">
            {textoPrecio(sku.precio)}
            {subtotal ? ` · Subtotal ${subtotal.formatearSoles()}` : ""}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3">
          {disponible ? (
            <form action={cambiarCantidadDelCarrito} className="flex items-center gap-2">
              <input type="hidden" name="sku" value={sku.codigo} />
              <button
                type="submit"
                name="cantidad"
                value={cantidad - 1}
                disabled={cantidad <= 1}
                aria-label={`Disminuir cantidad de ${producto.nombre}`}
                className={`${BOTON_CANTIDAD} ${ANILLO}`}
              >
                −
              </button>
              <span className="min-w-24 text-center text-sm font-bold">Cantidad: {cantidad}</span>
              <button
                type="submit"
                name="cantidad"
                value={cantidad + 1}
                disabled={cantidad >= MAX_POR_LINEA}
                aria-label={`Aumentar cantidad de ${producto.nombre}`}
                className={`${BOTON_CANTIDAD} ${ANILLO}`}
              >
                +
              </button>
            </form>
          ) : null}
          <form action={quitarDelCarrito}>
            <input type="hidden" name="sku" value={sku.codigo} />
            <button
              type="submit"
              aria-label={`Quitar ${producto.nombre} (${sku.color.nombre}, talla ${sku.talla.nombre})`}
              className={`h-11 rounded-full px-4 text-sm font-bold text-aspire-indigo underline underline-offset-4 ${ANILLO}`}
            >
              Quitar
            </button>
          </form>
        </div>
      </div>
    </li>
  );
}

export function CarritoVista({
  carrito,
  cupon,
  codigoCupon,
  codigoInvalido,
  entrega,
  envio,
  pedidosActivos,
}: {
  carrito: CarritoResuelto;
  pedidosActivos: boolean;
  cupon: ResumenCupon | null;
  codigoCupon: string | null;
  codigoInvalido: boolean;
  entrega: Entrega | null;
  envio: ResumenEnvio | null;
}) {
  const lineasConCupon = cupon?.estado === "aplicado" ? cupon.lineas : null;
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-8 lg:px-14 lg:py-10">
      <h1 className="mb-8 font-display text-4xl font-bold text-aspire-azul sm:text-5xl">
        Tu carrito
      </h1>

      {carrito.retiradas > 0 ? (
        <p
          role="status"
          className="mb-6 rounded-xl bg-aspire-lavanda p-4 text-sm text-aspire-noche"
        >
          {carrito.retiradas === 1
            ? "1 producto de tu carrito ya no está a la venta y no se incluye."
            : `${carrito.retiradas} productos de tu carrito ya no están a la venta y no se incluyen.`}
        </p>
      ) : null}

      {carrito.lineas.length === 0 ? (
        <div className="flex flex-col items-start gap-4 rounded-xl bg-aspire-lavanda p-8 text-aspire-noche">
          <p className="text-lg font-bold">Tu carrito está vacío</p>
          <p>Elige un producto, su color y su talla, y agrégalo para verlo aquí.</p>
          <Link
            href="/"
            className={`inline-flex h-12 items-center rounded-full bg-aspire-azul px-6 font-bold text-white ${ANILLO}`}
          >
            Seguir comprando
          </Link>
        </div>
      ) : (
        <div className="grid gap-8 lg:grid-cols-[1fr_22rem] lg:gap-14">
          <section aria-label="Productos en el carrito">
            <ul className="border-t border-noche-4/20">
              {carrito.lineas.map((linea) => (
                <Linea
                  key={linea.sku.codigo}
                  linea={linea}
                  conCupon={linea.disponible ? lineasConCupon?.get(linea.sku.codigo) : undefined}
                />
              ))}
            </ul>
            {carrito.hayNoDisponibles ? (
              <p className="mt-4 text-sm text-noche-4">
                Los productos «Ya no disponible» no se incluyen en el total. Puedes quitarlos.
              </p>
            ) : null}
          </section>

          <ResumenCarrito
            total={carrito.total}
            cupon={cupon}
            codigoCupon={codigoCupon}
            codigoInvalido={codigoInvalido}
            entrega={entrega}
            envio={envio}
            pedidosActivos={pedidosActivos}
          />
        </div>
      )}
    </div>
  );
}
