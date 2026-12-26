import { createHmac, randomInt, randomUUID } from "node:crypto";
import { createServer, type IncomingMessage } from "node:http";
import { z } from "zod";
import {
  errorApi,
  respuestaConfirmarPago,
  respuestaCotizacionEnvio,
  respuestaDisponibilidad,
  respuestaEstadoPedido,
  respuestaFormularioPago,
  respuestaPedidoCreado,
  solicitudConfirmarPago,
  solicitudCotizacionEnvio,
  solicitudDisponibilidad,
  solicitudPedido,
} from "../contratos/esquemas";
import { controlPedido, type ControlPedido } from "./datos-pago";

// ERP falso para las e2e del pago: valida lo que manda la tienda y lo que responde con el contrato, y
// verifica la firma como el ERP con `PASARELA=simulador`. Las pruebas preparan cada pedido con
// `PUT /control/<número>`. No reemplaza la prueba contra el ERP real.

const CLAVE_HMAC = "simulador-clave-hmac-de-prueba";
const PRECIO = "199.90";

type Pedido = ControlPedido & { transacciones: Set<string>; formularios: number };
const pedidos = new Map<string, Pedido>();

const crear = (control: ControlPedido): Pedido => ({
  ...control,
  transacciones: new Set(),
  formularios: 0,
});

class Fallo extends Error {
  constructor(
    readonly status: number,
    readonly cuerpo: unknown,
  ) {
    super(`HTTP ${status}`);
  }
}
const falla = (status: number, error: string): never => {
  throw new Fallo(status, errorApi.parse({ error, mensaje: "Rechazado por el ERP falso" }));
};

async function leer(req: IncomingMessage): Promise<unknown> {
  const partes: Buffer[] = [];
  for await (const parte of req) partes.push(parte as Buffer);
  const texto = Buffer.concat(partes).toString("utf8");
  return texto ? JSON.parse(texto) : undefined;
}

const esquemaRespuesta = z.object({
  orderStatus: z.enum(["PAID", "UNPAID"]),
  orderDetails: z.object({ orderId: z.string() }),
  transactions: z.tuple([
    z.object({ uuid: z.string(), amount: z.number().int(), currency: z.literal("PEN") }),
  ]),
});

function confirmar(numero: string, pedido: Pedido, cuerpo: unknown) {
  const campos = solicitudConfirmarPago.parse(cuerpo);
  if (pedido.caidasAlConfirmar > 0) {
    pedido.caidasAlConfirmar--;
    falla(500, "error_interno");
  }
  const firma = createHmac("sha256", CLAVE_HMAC).update(campos["kr-answer"]).digest("hex");
  if (firma !== campos["kr-hash"]) falla(422, "firma_invalida");
  const r = esquemaRespuesta.parse(JSON.parse(campos["kr-answer"]));
  const [t] = r.transactions;
  if (r.orderDetails.orderId !== numero) falla(422, "solicitud_invalida");
  if (t.amount !== Number(pedido.total.replace(".", ""))) falla(422, "solicitud_invalida");
  if (r.orderStatus === "PAID" && !pedido.transacciones.has(t.uuid)) {
    pedido.transacciones.add(t.uuid);
    // El worker del ERP confirma después, no en la misma respuesta.
    setTimeout(() => (pedido.estado = pedido.alPagar), 1_000);
  }
  if (pedido.estado === "pagado") return { estado: "pagado" };
  return { estado: r.orderStatus === "PAID" ? "procesando" : "rechazado" };
}

function crearPedido(cuerpo: unknown) {
  const s = solicitudPedido.parse(cuerpo);
  // Al azar: la base de pruebas puede conservar pedidos de otra corrida.
  const numero = `PW-${randomInt(900_000, 1_000_000)}`;
  const vence = new Date(Date.now() + 30 * 60_000).toISOString();
  pedidos.set(
    numero,
    crear({
      total: s.total_esperado,
      estado: "esperando_pago",
      alPagar: "pagado",
      caidasAlConfirmar: 0,
    }),
  );
  return respuestaPedidoCreado.parse({
    pedido_id: numero,
    vence_en: vence,
    lineas: s.lineas.map((l) => ({
      sku_id: l.sku_id,
      cantidad: l.cantidad,
      precio_unitario: PRECIO,
      descuento: "0.00",
      total: PRECIO,
      participa_cupon: false,
    })),
    descuento: "0.00",
    envio: s.costo_envio_esperado,
    motivo_envio: "monto",
    cupon_aplicado: false,
    total: s.total_esperado,
  });
}

async function responder(req: IncomingMessage): Promise<unknown> {
  const ruta = new URL(req.url ?? "/", "http://erp").pathname;
  const cuerpo = await leer(req);
  if (ruta === "/salud") return { estado: "ok" };

  const control = /^\/control\/(PW-\d{6})$/.exec(ruta)?.[1];
  if (control) {
    if (req.method === "PUT") pedidos.set(control, crear(controlPedido.parse(cuerpo)));
    const p = pedidos.get(control);
    return { cobros: p?.transacciones.size ?? 0, formularios: p?.formularios ?? 0 };
  }

  if (!/^Bearer \S{32,}$/.test(req.headers.authorization ?? "")) falla(401, "no_autorizado");
  if (ruta === "/v1/disponibilidad") {
    const s = solicitudDisponibilidad.parse(cuerpo);
    return respuestaDisponibilidad.parse({
      lineas: s.lineas.map((l) => ({ sku_id: l.sku_id, precio: PRECIO, nivel: "disponible" })),
      cabe_en_un_almacen: true,
    });
  }
  if (ruta === "/v1/envio/cotizacion") {
    solicitudCotizacionEnvio.parse(cuerpo);
    return respuestaCotizacionEnvio.parse({ envio: "0.00", motivo: "monto", plazo: null });
  }
  if (ruta === "/v1/pedidos" && req.method === "POST") return crearPedido(cuerpo);

  const [, numero = "", accion = ""] =
    /^\/v1\/pedidos\/(PW-\d{6})(\/pago|\/pago\/confirmar)?$/.exec(ruta) ?? [];
  const pedido = pedidos.get(numero);
  if (!pedido) return falla(404, "no_encontrado");
  if (accion === "/pago/confirmar") {
    return respuestaConfirmarPago.parse(confirmar(numero, pedido, cuerpo));
  }
  if (accion === "/pago") {
    if (pedido.estado !== "esperando_pago") falla(409, `pedido_${pedido.estado}`);
    pedido.formularios++;
    return respuestaFormularioPago.parse({
      form_token: `sim-${randomUUID()}`,
      llave_publica: pedido.llavePublica ?? "simulador:llave-publica-de-prueba",
      monto: pedido.total,
    });
  }
  return respuestaEstadoPedido.parse({
    numero,
    estado: pedido.estado,
    ...(pedido.estado === "pagado" ? { comprobante: "B004-00000001" } : {}),
  });
}

createServer((req, res) => {
  void responder(req)
    .then((cuerpo) => ({ status: 200, cuerpo }))
    .catch((error: unknown) => {
      if (error instanceof Fallo) return { status: error.status, cuerpo: error.cuerpo };
      console.error("ERP falso:", error);
      return { status: 422, cuerpo: { error: "solicitud_invalida", mensaje: "Fuera de contrato" } };
    })
    .then(({ status, cuerpo }) => {
      res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(cuerpo));
    });
}).listen(Number(process.env.PORT), "127.0.0.1");
