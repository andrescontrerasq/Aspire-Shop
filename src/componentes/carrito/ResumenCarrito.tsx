import Link from "next/link";
import { aplicarCupon, quitarCupon } from "@/carrito/acciones";
import type { ResumenCupon } from "@/carrito/cupon";
import type { Entrega, ResumenEnvio } from "@/carrito/envio";
import type { Dinero } from "@/dinero/dinero";
import { EnvioCarrito } from "./EnvioCarrito";

const ANILLO = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const ENLACE = `text-sm font-bold text-aspire-indigo underline underline-offset-4 ${ANILLO}`;

function Fila({ nombre, valor }: { nombre: string; valor: string }) {
  return (
    <p className="flex items-baseline justify-between gap-4">
      <span>{nombre}</span>
      <span>{valor}</span>
    </p>
  );
}

function Cupon({
  cupon,
  codigo,
  codigoInvalido,
}: {
  cupon: ResumenCupon | null;
  codigo: string | null;
  codigoInvalido: boolean;
}) {
  const aviso = codigoInvalido
    ? "Ese código no es válido. Usa solo letras, números y guiones."
    : cupon && cupon.estado !== "aplicado"
      ? cupon.mensaje
      : null;
  return (
    <div className="flex flex-col gap-2">
      <form action={aplicarCupon} className="flex flex-col gap-2">
        <label htmlFor="cupon" className="text-sm font-bold">
          Código de cupón
        </label>
        <div className="flex gap-2">
          {/* La clave vacía el campo al quitar el cupón: React conservaría lo escrito. */}
          <input
            key={codigo ?? ""}
            id="cupon"
            name="cupon"
            required
            maxLength={40}
            autoComplete="off"
            autoCapitalize="characters"
            defaultValue={codigo ?? ""}
            className={`h-11 min-w-0 flex-1 rounded-full border border-noche-4 bg-white px-4 text-base uppercase ${ANILLO}`}
          />
          <button
            type="submit"
            className={`h-11 rounded-full bg-aspire-azul px-5 text-sm font-bold text-white ${ANILLO}`}
          >
            Aplicar
          </button>
        </div>
      </form>
      <p role="status" className="text-sm font-bold">
        {aviso ?? (cupon?.estado === "aplicado" ? `Cupón ${cupon.codigo} aplicado.` : "")}
      </p>
      {codigo ? (
        <form action={quitarCupon}>
          <button type="submit" className={`h-11 ${ENLACE}`}>
            Quitar cupón
          </button>
        </form>
      ) : null}
    </div>
  );
}

export function ResumenCarrito({
  total,
  cupon,
  codigoCupon,
  codigoInvalido,
  entrega,
  envio,
  pedidosActivos,
}: {
  total: Dinero | null;
  pedidosActivos: boolean;
  cupon: ResumenCupon | null;
  codigoCupon: string | null;
  codigoInvalido: boolean;
  entrega: Entrega | null;
  envio: ResumenEnvio | null;
}) {
  const aplicado = cupon?.estado === "aplicado" ? cupon : null;
  const productos = aplicado ? aplicado.total : total;
  const cuponDeEnvio = aplicado?.envioGratis ?? false;
  const cotizado = envio?.estado === "cotizado" ? envio : null;
  // Con cupón de envío gratis, el envío cotizado no se cobra (el ERP lo aplica al pedir).
  const regalado = cuponDeEnvio && cotizado !== null && cotizado.motivo !== "recojo";
  const aPagar = productos && cotizado && !regalado ? productos.sumar(cotizado.envio) : productos;
  return (
    <aside
      aria-labelledby="titulo-resumen"
      className="flex h-fit flex-col gap-4 rounded-xl bg-aspire-lavanda p-6 text-aspire-noche"
    >
      <h2 id="titulo-resumen" className="text-lg font-bold text-aspire-azul">
        Resumen
      </h2>
      <Cupon cupon={cupon} codigo={codigoCupon} codigoInvalido={codigoInvalido} />
      <EnvioCarrito entrega={entrega} envio={envio} cuponDeEnvio={cuponDeEnvio} />
      {aplicado || cotizado ? (
        <>
          {productos ? (
            <Fila nombre="Productos" valor={(aplicado?.subtotal ?? productos).formatearSoles()} />
          ) : null}
          {aplicado && !aplicado.descuento.esCero() ? (
            <Fila nombre="Descuento" valor={`−${aplicado.descuento.formatearSoles()}`} />
          ) : null}
          {cotizado ? (
            <Fila
              nombre="Envío"
              valor={
                regalado
                  ? "Gratis con tu cupón"
                  : cotizado.envio.esCero()
                    ? "Gratis"
                    : cotizado.envio.formatearSoles()
              }
            />
          ) : null}
        </>
      ) : null}
      <p className="flex items-baseline justify-between gap-4">
        <span>{cotizado ? "Total estimado" : "Total"}</span>
        <span className="text-lg font-bold">
          {aPagar ? aPagar.formatearSoles() : "Total por confirmar"}
        </span>
      </p>
      {cuponDeEnvio && entrega?.tipo !== "recojo" ? (
        <p className="text-sm">Tu cupón te da envío gratis: se aplica al hacer el pedido.</p>
      ) : null}
      {aplicado && !aplicado.cabeEnUnAlmacen ? (
        <p className="text-sm">
          Por stock, estos productos no pueden salir en un solo envío. Prueba con menos cantidad.
        </p>
      ) : null}
      <p className="text-sm text-noche-4">
        El precio, el stock y el envío los confirmamos al pagar.
      </p>
      {pedidosActivos ? (
        <Link
          href="/checkout"
          prefetch={false}
          className={`inline-flex h-13 items-center justify-center rounded-full bg-aspire-azul px-7 text-center font-bold text-white ${ANILLO}`}
        >
          Continuar con el pedido
        </Link>
      ) : (
        // Sin pago (W6) no se reserva: por ahora es un marcador.
        <span className="inline-flex h-13 items-center justify-center rounded-full bg-aspire-azul/40 px-7 text-center font-bold text-white">
          Pagar (próximamente)
        </span>
      )}
      <Link href="/" className={`self-start ${ENLACE}`}>
        Seguir comprando
      </Link>
    </aside>
  );
}
