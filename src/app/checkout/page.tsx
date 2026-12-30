import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { resolver } from "@/carrito/carrito";
import {
  NOMBRE_COOKIE,
  NOMBRE_COOKIE_CUPON,
  NOMBRE_COOKIE_ENTREGA,
  leerCarrito,
} from "@/carrito/cookie";
import { normalizarCupon } from "@/carrito/cupon";
import { leerEntrega } from "@/carrito/envio";
import { catalogoActual } from "@/catalogo/actual";
import { buscarSku } from "@/catalogo/catalogo";
import { MarcoCuenta } from "@/componentes/cuenta/MarcoCuenta";
import { ENLACE } from "@/componentes/cuenta/piezas";
import type { EntregaElegida } from "@/componentes/pedido/EntregaDelPedido";
import { AvisoPagoPorAclarar } from "@/componentes/pedido/AvisoPagoPorAclarar";
import { FormularioPedido } from "@/componentes/pedido/FormularioPedido";
import { PedidoReservado } from "@/componentes/pedido/PedidoReservado";
import { listarDirecciones } from "@/cuentas/direcciones";
import { obtenerPerfil } from "@/cuentas/perfil";
import { requerirSesion } from "@/cuentas/sesion";
import { baseDeDatos } from "@/db/servidor";
import { cotizarPedido, type EntregaACotizar } from "@/pedidos/cotizar";
import { consultarPedidoWeb } from "@/pedidos/pago";
import { pagoPorAclarar, pedidoVigente } from "@/pedidos/registro";
import { opcionesDeCanje } from "@/puntos/opciones";
import {
  clienteErpDePedidos,
  exigirPedidosActivos,
  puedeConsultarEstado,
  puedeCotizar,
  tiendasDeRecojo,
} from "@/pedidos/servidor";
import { direccionDeTienda, opcionesDeRecojo } from "@/pedidos/tiendas";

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

/**
 * Abrió el pago y volvió: la pasarela pudo cobrarle y avisar solo al ERP. Si no responde, se sigue
 * como antes; el ERP igual no entrega otro formulario.
 */
async function yaTieneUnPago(clienteId: string, numero: string): Promise<boolean> {
  const erp = clienteErpDePedidos({ intentos: 1 });
  if (!erp || !puedeConsultarEstado(clienteId)) return false;
  const { estado } = await consultarPedidoWeb({
    db: baseDeDatos(),
    erp,
    clienteId,
    numero,
    ahora: new Date(),
  });
  return ["procesando", "en_revision", "atendido", "pagado"].includes(estado);
}

type Pedida = { entrega?: string; direccion?: string; tienda?: string };

async function Contenido({ pedida }: { pedida: Pedida }) {
  const cliente = await requerirSesion();
  const db = baseDeDatos();
  const vigente = await pedidoVigente(db, cliente.id, new Date());
  if (vigente?.pagoEnProceso) redirect(`/checkout/pedido/${vigente.numero}`);
  if (vigente?.pagoAbierto && (await yaTieneUnPago(cliente.id, vigente.numero))) {
    redirect(`/checkout/pedido/${vigente.numero}`);
  }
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
  // Sin elegir aquí, vale lo que eligió en el carrito. Con una dirección en la URL, es un envío.
  const enCarrito = leerEntrega(jar.get(NOMBRE_COOKIE_ENTREGA)?.value)?.tipo;
  const recojo = pedida.direccion ? false : (pedida.entrega ?? enCarrito) === "recojo";
  // Solo vale un id de la propia lista; si no, la predeterminada (va primera).
  const elegida = direcciones.find((d) => d.id === pedida.direccion) ?? direcciones[0];

  const cupon = normalizarCupon(jar.get(NOMBRE_COOKIE_CUPON)?.value);
  const cotizar = async (entrega: EntregaACotizar): ReturnType<typeof cotizarPedido> => {
    const erp = clienteErpDePedidos();
    return erp && (await puedeCotizar())
      ? cotizarPedido({
          erp,
          lineas: carrito.lineas.map((l) => ({ skuId: l.sku.id, cantidad: l.cantidad })),
          cupon,
          entrega,
        })
      : {
          estado: "no_disponible",
          mensaje: "No podemos confirmar tu pedido ahora. Inténtalo en unos minutos.",
        };
  };

  let entrega: EntregaElegida;
  let cotizacion: Awaited<ReturnType<typeof cotizar>> | null = null;
  if (recojo) {
    const localId = pedida.tienda ?? null;
    const tiendas = await tiendasDeRecojo();
    cotizacion = tiendas
      ? await cotizar({ tipo: "recojo", localId })
      : { estado: "no_disponible", mensaje: "No podemos mostrar las tiendas ahora." };
    const opciones = opcionesDeRecojo(tiendas ?? [], cotizacion.recojo ?? []);
    entrega = {
      tipo: "recojo",
      tiendas: opciones.map((t) => ({
        id: t.id,
        nombre: t.nombre,
        direccion: direccionDeTienda(t),
        horario: t.horario,
        disponible: t.disponible,
      })),
      elegida: cotizacion.estado === "listo" ? localId : null,
      telefono: (direcciones[0]?.telefono ?? "").replace(/^\+51/, ""),
    };
  } else {
    if (elegida) cotizacion = await cotizar({ tipo: "despacho", ubigeo: elegida.ubigeo! });
    entrega = {
      tipo: "despacho",
      direcciones: direcciones.map((d) => ({
        id: d.id,
        texto: `${d.destinatario} · ${d.linea}, ${d.distrito}, ${d.departamento}`,
      })),
      elegida: elegida?.id ?? null,
    };
  }

  const perfil = await obtenerPerfil(db, cliente.id);
  return (
    <FormularioPedido
      entrega={entrega}
      lineas={carrito.lineas.map((l) => ({
        nombre: `${l.producto.nombre} (${l.sku.color.nombre}, talla ${l.sku.talla.nombre})`,
        cantidad: l.cantidad,
      }))}
      cotizacion={
        cotizacion?.estado === "listo"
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
          : cotizacion && { estado: cotizacion.estado, mensaje: cotizacion.mensaje }
      }
      nombreInicial={perfil?.nombre ?? cliente.nombre}
      documento={perfil?.documento ?? null}
    />
  );
}

export default async function PaginaPedido({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  exigirPedidosActivos();
  const parametros = await searchParams;
  const uno = (nombre: string) => {
    const valor = parametros[nombre];
    return typeof valor === "string" ? valor : undefined;
  };
  return (
    <MarcoCuenta titulo="Tu pedido" ancho="medio">
      <PagoAnterior />
      <Contenido
        pedida={{ entrega: uno("entrega"), direccion: uno("direccion"), tienda: uno("tienda") }}
      />
    </MarcoCuenta>
  );
}
