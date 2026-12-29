import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { resolver } from "@/carrito/carrito";
import { NOMBRE_COOKIE, NOMBRE_COOKIE_CUPON, leerCarrito } from "@/carrito/cookie";
import { normalizarCupon } from "@/carrito/cupon";
import { catalogoActual } from "@/catalogo/actual";
import { buscarSku } from "@/catalogo/catalogo";
import { MarcoCuenta } from "@/componentes/cuenta/MarcoCuenta";
import { ENLACE } from "@/componentes/cuenta/piezas";
import { AvisoPagoPorAclarar } from "@/componentes/pedido/AvisoPagoPorAclarar";
import { FormularioPedido } from "@/componentes/pedido/FormularioPedido";
import { PedidoReservado } from "@/componentes/pedido/PedidoReservado";
import { listarDirecciones } from "@/cuentas/direcciones";
import { obtenerPerfil } from "@/cuentas/perfil";
import { requerirSesion } from "@/cuentas/sesion";
import { baseDeDatos } from "@/db/servidor";
import { cotizarPedido } from "@/pedidos/cotizar";
import { pagoPorAclarar, pedidoVigente } from "@/pedidos/registro";
import { opcionesDeCanje } from "@/puntos/opciones";
import { clienteErpDePedidos, exigirPedidosActivos, puedeCotizar } from "@/pedidos/servidor";

export const metadata: Metadata = {
  title: "Tu pedido",
  robots: { index: false, follow: false },
};

function Aviso({ texto, href, enlace }: { texto: string; href: string; enlace: string }) {
  return (
    <>
      <p className="mb-4 text-base text-aspire-noche">{texto}</p>
      <Link href={href} prefetch={false} className={ENLACE}>
        {enlace}
      </Link>
    </>
  );
}

/** Va antes de todo, también con el carrito vacío: evita que se pague dos veces la misma compra. */
async function PagoAnterior() {
  const cliente = await requerirSesion();
  const anterior = await pagoPorAclarar(baseDeDatos(), cliente.id, new Date());
  return anterior ? <AvisoPagoPorAclarar {...anterior} /> : null;
}

async function Contenido({ direccionPedida }: { direccionPedida: string | undefined }) {
  const cliente = await requerirSesion();
  const db = baseDeDatos();
  const vigente = await pedidoVigente(db, cliente.id, new Date());
  if (vigente?.pagoEnProceso) redirect(`/checkout/pedido/${vigente.numero}`);
  if (vigente) {
    return (
      <PedidoReservado
        numero={vigente.numero}
        venceEn={vigente.venceEn}
        puntos={await opcionesDeCanje(cliente.id, vigente)}
      />
    );
  }

  const catalogo = await catalogoActual();
  const jar = await cookies();
  const carrito = resolver(leerCarrito(jar.get(NOMBRE_COOKIE)?.value), (codigo) =>
    buscarSku(catalogo, codigo),
  );
  if (carrito.lineas.length === 0) {
    return <Aviso texto="Tu carrito está vacío." href="/productos" enlace="Ver productos" />;
  }
  if (carrito.hayNoDisponibles) {
    return (
      <Aviso
        texto="Hay productos que ya no están disponibles. Quítalos para continuar."
        href="/carrito"
        enlace="Volver al carrito"
      />
    );
  }

  const direcciones = (await listarDirecciones(db, cliente.id)).filter((d) => d.ubigeo);
  // Solo vale un id de la propia lista; si no, la predeterminada (va primera).
  const elegida = direcciones.find((d) => d.id === direccionPedida) ?? direcciones[0];
  if (!elegida) {
    return (
      <Aviso
        texto="Necesitas una dirección con su distrito para pedir el envío."
        href="/cuenta/direcciones"
        enlace="Ir a mis direcciones"
      />
    );
  }

  const erp = clienteErpDePedidos();
  const cupon = normalizarCupon(jar.get(NOMBRE_COOKIE_CUPON)?.value);
  const cotizacion =
    erp && (await puedeCotizar())
      ? await cotizarPedido({
          erp,
          lineas: carrito.lineas.map((l) => ({ skuId: l.sku.id, cantidad: l.cantidad })),
          cupon,
          entrega: { tipo: "despacho", ubigeo: elegida.ubigeo! },
        })
      : ({
          estado: "no_disponible",
          mensaje: "No podemos confirmar tu pedido ahora. Inténtalo en unos minutos.",
        } as const);

  const perfil = await obtenerPerfil(db, cliente.id);
  return (
    <FormularioPedido
      direcciones={direcciones.map((d) => ({
        id: d.id,
        texto: `${d.destinatario} · ${d.linea}, ${d.distrito}, ${d.departamento}`,
      }))}
      elegida={elegida.id}
      lineas={carrito.lineas.map((l) => ({
        nombre: `${l.producto.nombre} (${l.sku.color.nombre}, talla ${l.sku.talla.nombre})`,
        cantidad: l.cantidad,
      }))}
      cotizacion={
        cotizacion.estado === "listo"
          ? {
              estado: "listo",
              lineas: JSON.stringify(
                cotizacion.lineas.map((l) => [l.sku_id, l.cantidad, l.precio_unitario_esperado]),
              ),
              cupon: cupon ?? "",
              productos: cotizacion.productos.formatearSoles(),
              descuento: cotizacion.descuento.esCero()
                ? null
                : cotizacion.descuento.formatearSoles(),
              envio: cotizacion.envio.aTexto(),
              envioTexto: cotizacion.envio.esCero() ? "Gratis" : cotizacion.envio.formatearSoles(),
              total: cotizacion.total.aTexto(),
              totalTexto: cotizacion.total.formatearSoles(),
              plazo: cotizacion.plazo,
            }
          : { estado: "no_disponible", mensaje: cotizacion.mensaje }
      }
      nombreInicial={perfil?.nombre ?? cliente.nombre}
      documento={perfil?.documento ?? null}
    />
  );
}

export default async function PaginaPedido({
  searchParams,
}: {
  searchParams: Promise<{ direccion?: string | string[] }>;
}) {
  exigirPedidosActivos();
  const { direccion } = await searchParams;
  return (
    <MarcoCuenta titulo="Tu pedido" ancho="medio">
      <PagoAnterior />
      <Contenido direccionPedida={typeof direccion === "string" ? direccion : undefined} />
    </MarcoCuenta>
  );
}
