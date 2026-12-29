import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NumeroPedidoWeb } from "../../../../../contratos/esquemas";
import { MarcoCuenta } from "@/componentes/cuenta/MarcoCuenta";
import { ENLACE } from "@/componentes/cuenta/piezas";
import { ActualizarEstado } from "@/componentes/pedido/ActualizarEstado";
import { requerirSesion } from "@/cuentas/sesion";
import { baseDeDatos } from "@/db/servidor";
import { consultarPedidoWeb, type EstadoDelPago, type EstadoDelPedido } from "@/pedidos/pago";
import {
  clienteErpDePedidos,
  exigirPedidosActivos,
  puedeConsultarEstado,
  tiendasDeRecojo,
} from "@/pedidos/servidor";
import { direccionDeTienda } from "@/pedidos/tiendas";

export const metadata: Metadata = {
  title: "Estado de tu pedido",
  robots: { index: false, follow: false },
};

const PLAZO_DEVOLUCION =
  "No pudimos confirmar el pedido y devolvimos tu pago. Puede tardar hasta 15 días en verse en tu cuenta o tarjeta.";

const OTRO_PAGO: Record<EstadoDelPago, string> = {
  procesando: "Recibimos otro pago de este pedido y lo estamos procesando. No pagues otra vez.",
  en_revision:
    "Recibimos otro pago de este pedido y lo estamos revisando. No pagues otra vez: te avisaremos por correo.",
  devuelto:
    "También devolvimos otro pago de este pedido. Puede tardar hasta 15 días en verse en tu cuenta o tarjeta.",
  atendido: "El otro pago de este pedido ya fue atendido.",
};

type Texto = { titulo: string; detalle: string; enlace?: { href: string; texto: string } };

function textoDe(pedido: EstadoDelPedido): Texto {
  const carrito = { href: "/carrito", texto: "Volver al carrito" };
  switch (pedido.estado) {
    case "pagado":
      return {
        titulo: "Pago confirmado",
        detalle: pedido.recojo
          ? "Gracias por tu compra. Ya puedes recoger tu pedido: lo guardamos 7 días y la fecha límite va en tu correo."
          : "Gracias por tu compra. Ya estamos preparando tu pedido.",
        enlace: { href: "/productos", texto: "Seguir comprando" },
      };
    case "despachado":
      return pedido.recojo
        ? { titulo: "Pedido entregado", detalle: "Ya recogiste tu pedido. ¡Gracias por tu compra!" }
        : { titulo: "Pedido despachado", detalle: "Tu pedido ya salió." };
    case "procesando":
      return { titulo: "Estamos procesando tu pago", detalle: "No pagues otra vez." };
    case "en_revision":
      return {
        titulo: "Tu pago está en revisión",
        detalle:
          "Recibimos tu pago, pero todavía no podemos confirmar el pedido. No pagues otra vez: lo estamos revisando y te avisaremos por correo.",
      };
    case "devuelto":
      return pedido.sigueReservado
        ? {
            titulo: "Te devolvimos el dinero",
            detalle: `${PLAZO_DEVOLUCION} Tus productos siguen reservados: si aún los quieres, puedes pagar de nuevo.`,
            enlace: { href: "/checkout", texto: "Ir a pagar" },
          }
        : { titulo: "Te devolvimos el dinero", detalle: PLAZO_DEVOLUCION, enlace: carrito };
    case "atendido":
      return {
        titulo: "Tu pago ya fue atendido",
        detalle:
          "Revisamos tu pago y quedó resuelto. No pagues otra vez este pedido. Si tienes dudas, escríbenos con el número de pedido.",
      };
    case "esperando_pago":
      return {
        titulo: "Tu pedido espera el pago",
        detalle: "Tus productos siguen reservados.",
        enlace: { href: "/checkout", texto: "Ir a pagar" },
      };
    case "vencido":
      return pedido.pudoPagar
        ? {
            titulo: "La reserva venció",
            detalle:
              "No tenemos un pago confirmado de este pedido. Si ya pagaste o ves un cargo, no pagues otra vez: escríbenos con el número de pedido.",
            enlace: { href: "/carrito", texto: "No pagué: volver al carrito" },
          }
        : {
            titulo: "La reserva venció",
            detalle: "No recibimos un pago a tiempo y soltamos los productos.",
            enlace: carrito,
          };
    case "cancelado":
      if (pedido.recojo && pedido.conPago) {
        return {
          titulo: "Pedido cancelado",
          detalle:
            "Cancelamos el pedido después de tu pago. Un pedido que no se recoge en 7 días se cancela y se devuelve el dinero. Si tienes dudas, escríbenos con el número de pedido.",
        };
      }
      return pedido.conPago
        ? {
            titulo: "No pudimos completar tu pedido",
            detalle:
              "El pedido se canceló después de tu pago. Si ves un cargo, escríbenos con el número de pedido.",
          }
        : {
            titulo: "Pedido cancelado",
            detalle: pedido.pudoPagar
              ? "Tus productos ya no están reservados. Si ves un cargo, escríbenos con el número de pedido."
              : "Tus productos ya no están reservados.",
            enlace: carrito,
          };
    case "no_encontrado":
    case "sin_respuesta":
      return {
        titulo: "No pudimos consultar tu pedido",
        detalle: "Si ya pagaste, no pagues otra vez.",
      };
  }
}

async function DondeRecoger({ localId }: { localId: string }) {
  const tienda = (await tiendasDeRecojo())?.find((t) => t.id === localId);
  return (
    <section
      aria-labelledby="titulo-recojo"
      className="rounded-xl border-2 border-aspire-azul bg-white p-4 text-sm"
    >
      <h3 id="titulo-recojo" className="mb-1 text-base font-bold text-aspire-azul">
        Dónde recogerlo
      </h3>
      {tienda ? (
        <>
          <p className="font-bold">{tienda.nombre}</p>
          <p>{direccionDeTienda(tienda)}</p>
          {tienda.horario ? <p>{tienda.horario}</p> : null}
        </>
      ) : (
        <p>En la tienda que elegiste. La dirección está en el correo de tu pedido.</p>
      )}
    </section>
  );
}

async function Contenido({ numero }: { numero: string }) {
  const cliente = await requerirSesion();
  // Un solo intento: la página se vuelve a pedir sola.
  const erp = clienteErpDePedidos({ intentos: 1 });
  const pedido: EstadoDelPedido =
    erp && puedeConsultarEstado(cliente.id)
      ? await consultarPedidoWeb({
          db: baseDeDatos(),
          erp,
          clienteId: cliente.id,
          numero,
          ahora: new Date(),
        })
      : { estado: "sin_respuesta" };
  if (pedido.estado === "no_encontrado") notFound();

  const { titulo, detalle, enlace } = textoDe(pedido);
  return (
    <div className="flex flex-col gap-3 text-aspire-noche">
      <h2 className="text-lg font-bold">{titulo}</h2>
      <p>Pedido {numero}</p>
      {"comprobante" in pedido && pedido.comprobante ? (
        <p>Comprobante {pedido.comprobante}</p>
      ) : null}
      <p>{detalle}</p>
      {"otroPago" in pedido && pedido.otroPago ? (
        <p className="rounded-xl border-2 border-aspire-azul bg-white p-4 text-sm">
          {OTRO_PAGO[pedido.otroPago]}
        </p>
      ) : null}
      {pedido.estado === "pagado" && pedido.recojo ? (
        <DondeRecoger localId={pedido.recojo} />
      ) : null}
      {pedido.estado === "procesando" || pedido.estado === "sin_respuesta" ? (
        <ActualizarEstado />
      ) : null}
      {enlace ? (
        <Link href={enlace.href} prefetch={false} className={ENLACE}>
          {enlace.texto}
        </Link>
      ) : null}
    </div>
  );
}

export default async function PaginaEstadoDelPedido({
  params,
}: {
  params: Promise<{ numero: string }>;
}) {
  exigirPedidosActivos();
  const numero = NumeroPedidoWeb.safeParse((await params).numero);
  if (!numero.success) notFound();
  return (
    <MarcoCuenta titulo="Tu pedido" ancho="medio">
      <Contenido numero={numero.data} />
    </MarcoCuenta>
  );
}
