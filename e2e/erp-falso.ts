import { createHmac, randomInt, randomUUID } from "node:crypto";
import { createServer, type IncomingMessage } from "node:http";
import { z } from "zod";
import {
  consultaQuitarCanjePuntos,
  errorApi,
  respuestaCanjePuntos,
  respuestaComprasCliente,
  respuestaConfirmarCanjePuntos,
  respuestaConfirmarPago,
  respuestaConfirmarVerificacion,
  respuestaCotizacionEnvio,
  respuestaDesvinculo,
  respuestaDisponibilidad,
  respuestaEstadoPedido,
  respuestaFormularioPago,
  respuestaInscripcionPuntos,
  respuestaLocales,
  respuestaPedidoCreado,
  respuestaPuntosCliente,
  respuestaQuitarCanjePuntos,
  respuestaVerificacion,
  solicitudCanjePuntos,
  solicitudConfirmarCanjePuntos,
  solicitudConfirmarPago,
  solicitudConfirmarVerificacion,
  solicitudCotizacionEnvio,
  solicitudDisponibilidad,
  solicitudInscripcionPuntos,
  solicitudPedido,
  solicitudVerificacion,
} from "../contratos/esquemas";
import { CODIGO_E2E, controlFicha, type ControlFicha } from "./datos-compras";
import { controlPedido, modoErp, TIENDAS, type ControlPedido } from "./datos-pago";

// ERP falso para las e2e del pago: valida lo que manda la tienda y lo que responde con el contrato, y
// verifica la firma como el ERP con `PASARELA=simulador`. Las pruebas preparan cada pedido con
// `PUT /control/<número>`. No reemplaza la prueba contra el ERP real.

const CLAVE_HMAC = "simulador-clave-hmac-de-prueba";
const PRECIO = "199.90";

type Canje = { puntos: number; reservado: boolean };
type Pedido = ControlPedido & {
  transacciones: Set<string>;
  formularios: number;
  canje: Canje | null;
};
const pedidos = new Map<string, Pedido>();
let modo: ReturnType<typeof modoErp.parse> = "normal";
/** Como el ERP: la misma clave de idempotencia devuelve la primera respuesta. */
const creados = new Map<string, { cliente: string; respuesta: unknown }>();

const crear = (control: ControlPedido): Pedido => ({
  ...control,
  transacciones: new Set(),
  formularios: 0,
  canje: null,
});

class Fallo extends Error {
  constructor(
    readonly status: number,
    readonly cuerpo: unknown,
  ) {
    super(`HTTP ${status}`);
  }
}
const falla = (status: number, error: string, detalle?: unknown): never => {
  throw new Fallo(
    status,
    errorApi.parse({
      error,
      mensaje: `Rechazado por el ERP falso: ${error}`,
      ...(detalle ? { detalle } : {}),
    }),
  );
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
  if (t.amount !== Number(aPagar(pedido).replace(".", ""))) falla(422, "solicitud_invalida");
  if (r.orderStatus === "PAID" && !pedido.transacciones.has(t.uuid)) {
    pedido.transacciones.add(t.uuid);
    // El worker del ERP confirma después, no en la misma respuesta.
    // Mientras tanto dice «procesando», que gana a un cobro anterior ya devuelto.
    const anterior = pedido.pago;
    pedido.pago = "procesando";
    setTimeout(() => {
      pedido.estado = pedido.alPagar;
      pedido.pago = anterior;
    }, 1_000);
  }
  if (pedido.estado === "pagado") return { estado: "pagado" };
  return { estado: r.orderStatus === "PAID" ? "procesando" : "rechazado" };
}

function crearPedido(cuerpo: unknown, clave: string) {
  const s = solicitudPedido.parse(cuerpo);
  const previo = creados.get(clave);
  if (previo) return previo.respuesta;
  const local = s.entrega.tipo === "recojo" ? s.entrega.local_id : null;
  if (local === TIENDAS.seAgota.id || local === TIENDAS.sinTodo.id) falla(409, "sin_stock");
  if (local !== null && local !== TIENDAS.completa.id) falla(422, "solicitud_invalida");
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
  const respuesta = respuestaPedidoCreado.parse({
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
    motivo_envio: local ? "recojo" : "monto",
    cupon_aplicado: false,
    total: s.total_esperado,
  });
  creados.set(clave, { cliente: s.cliente.cliente_web_id, respuesta });
  return respuesta;
}

// «Mis compras»: fichas por documento, código pendiente y vínculo por cuenta de la tienda.
const fichas = new Map<string, ControlFicha>();
const pendientes = new Map<string, string>();
const vinculos = new Map<string, string>();

function compras(req: IncomingMessage, url: URL, cuerpo: unknown): unknown {
  if (url.pathname === "/v1/clientes/verificacion") {
    const s = solicitudVerificacion.parse(cuerpo);
    const ficha = fichas.get(s.numero_documento);
    if (!ficha?.correo) return respuestaVerificacion.parse({ enviado: false });
    pendientes.set(s.cliente_web_id, s.numero_documento);
    return respuestaVerificacion.parse({ enviado: true, correo: ficha.correo });
  }
  if (url.pathname === "/v1/clientes/verificacion/confirmar") {
    const s = solicitudConfirmarVerificacion.parse(cuerpo);
    const documento = pendientes.get(s.cliente_web_id);
    if (!documento) return falla(422, "codigo_invalido", { motivo: "sin_codigo" });
    if (s.codigo !== CODIGO_E2E) falla(422, "codigo_invalido", { motivo: "incorrecto" });
    pendientes.delete(s.cliente_web_id);
    // Una ficha tiene una sola cuenta: el vínculo pasa a la última que la verificó (M3).
    for (const [cuenta, suyo] of vinculos) if (suyo === documento) vinculos.delete(cuenta);
    vinculos.set(s.cliente_web_id, documento);
    return respuestaConfirmarVerificacion.parse({ vinculado: true });
  }
  const [, cuenta = "", accion] =
    /^\/v1\/clientes\/([0-9a-f-]{36})\/(compras|vinculo|puntos|puntos\/inscripcion)$/.exec(
      url.pathname,
    ) ?? [];
  if (accion === "vinculo" && req.method === "DELETE") {
    vinculos.delete(cuenta);
    return respuestaDesvinculo.parse({ vinculado: false });
  }
  const ficha = fichas.get(vinculos.get(cuenta) ?? "");
  if (!accion || !ficha) return falla(404, "no_encontrado");
  if (ficha.caido) falla(500, "error_interno");
  if (accion === "puntos") return saldoDe(ficha);
  if (accion === "puntos/inscripcion") return inscribir(ficha, cuerpo);
  const desde = Number(url.searchParams.get("cursor") ?? 0);
  if (!Number.isInteger(desde)) falla(422, "solicitud_invalida");
  const hasta = desde + 20;
  return respuestaComprasCliente.parse({
    compras: ficha.compras.slice(desde, hasta),
    siguiente: ficha.compras.length > hasta ? String(hasta) : null,
  });
}

// Puntos: 1 punto = S/ 0.02, desde 100, de 5 en 5 y hasta el 30 % (puntos.md, reglas 12 y 13).
const solesDe = (puntos: number) => (puntos / 50).toFixed(2);

function saldoDe({ puntos: p }: ControlFicha) {
  const disponible = p.inscrito === "si" ? p.disponible : 0;
  return respuestaPuntosCliente.parse({
    inscrito: p.inscrito,
    disponible,
    por_liberar: p.porLiberar,
    valor_disponible: solesDe(disponible),
    minimo: 100,
    multiplo: 5,
    valor_punto: "0.02",
    tope_porcentaje: 30,
    terminos: { version: p.terminos, parrafos: [`Términos ${p.terminos} de prueba.`] },
  });
}

function inscribir({ puntos: p }: ControlFicha, cuerpo: unknown) {
  const s = solicitudInscripcionPuntos.parse(cuerpo);
  if (!s.acepta_terminos || s.terminos_version !== p.terminos) falla(422, "puntos_terminos");
  if (p.inscrito === "si") falla(422, "puntos_ya_inscrito");
  p.inscrito = "si";
  return respuestaInscripcionPuntos.parse({ inscrito: true });
}

/** Un punto vale 2 céntimos. Se resta en céntimos enteros. */
function aPagar({ total, canje }: Pedido): string {
  const centimos = Number(total.replace(".", "")) - (canje?.reservado ? canje.puntos * 2 : 0);
  return (centimos / 100).toFixed(2);
}

function canjear(req: IncomingMessage, url: URL, pedido: Pedido, cuerpo: unknown) {
  const confirmando = url.pathname.endsWith("/confirmar");
  const cuenta =
    req.method === "DELETE"
      ? consultaQuitarCanjePuntos.parse(Object.fromEntries(url.searchParams)).cliente_web_id
      : z.object({ cliente_web_id: z.string() }).parse(cuerpo).cliente_web_id;
  const ficha = fichas.get(vinculos.get(cuenta) ?? "");
  if (!ficha) return falla(404, "no_encontrado");
  if (pedido.estado !== "esperando_pago") falla(409, "pedido_no_editable");
  if (req.method === "DELETE") {
    pedido.canje = null;
    return respuestaQuitarCanjePuntos.parse({ quitado: true });
  }
  if (confirmando) {
    const { codigo } = solicitudConfirmarCanjePuntos.parse(cuerpo);
    if (!pedido.canje) return falla(422, "puntos_sin_codigo");
    if (pedido.canje.reservado) falla(422, "puntos_codigo_usado");
    if (codigo !== CODIGO_E2E) falla(422, "puntos_codigo_incorrecto");
    pedido.canje.reservado = true;
    if (pedido.caidasAlCanjear) {
      pedido.caidasAlCanjear--;
      falla(500, "error_interno");
    }
    const { puntos } = pedido.canje;
    return respuestaConfirmarCanjePuntos.parse({
      puntos,
      monto: solesDe(puntos),
      total_a_pagar: aPagar(pedido),
    });
  }
  const { puntos } = solicitudCanjePuntos.parse(cuerpo);
  if (pedido.canje?.reservado) falla(422, "puntos_ya_canjeado");
  if (puntos < 100) falla(422, "puntos_minimo");
  if (puntos > ficha.puntos.disponible) falla(422, "puntos_saldo_insuficiente");
  if (puntos * 2 * 100 > Number(pedido.total.replace(".", "")) * 30) falla(422, "puntos_tope");
  pedido.canje = { puntos, reservado: false };
  return respuestaCanjePuntos.parse({
    enviado: true,
    correo: ficha.correo,
    puntos,
    monto: solesDe(puntos),
  });
}

async function responder(req: IncomingMessage): Promise<unknown> {
  const url = new URL(req.url ?? "/", "http://erp");
  const ruta = url.pathname;
  const cuerpo = await leer(req);
  if (ruta === "/salud") return { estado: "ok" };

  if (ruta === "/control-modo") {
    modo = modoErp.parse(cuerpo);
    return { modo };
  }
  const cuenta = /^\/control-creados\/([\w-]+)$/.exec(ruta)?.[1];
  if (cuenta) return { cuantos: [...creados.values()].filter((c) => c.cliente === cuenta).length };

  const control = /^\/control\/(PW-\d{6})$/.exec(ruta)?.[1];
  if (control) {
    if (req.method === "PUT") pedidos.set(control, crear(controlPedido.parse(cuerpo)));
    const p = pedidos.get(control);
    return { cobros: p?.transacciones.size ?? 0, formularios: p?.formularios ?? 0 };
  }

  const canje = /^\/control-canje\/(PW-\d{6})$/.exec(ruta)?.[1];
  if (canje) {
    const c = pedidos.get(canje)?.canje;
    return { puntos: c?.reservado ? c.puntos : 0 };
  }

  const documento = /^\/control-compras\/(\w+)$/.exec(ruta)?.[1];
  if (documento) {
    if (req.method === "PUT") fichas.set(documento, controlFicha.parse(cuerpo));
    return { vinculada: [...vinculos.values()].includes(documento) };
  }

  if (!/^Bearer \S{32,}$/.test(req.headers.authorization ?? "")) falla(401, "no_autorizado");
  if (ruta.startsWith("/v1/clientes/")) return compras(req, url, cuerpo);
  if (ruta === "/v1/disponibilidad") {
    const s = solicitudDisponibilidad.parse(cuerpo);
    return respuestaDisponibilidad.parse({
      lineas: s.lineas.map((l) => ({ sku_id: l.sku_id, precio: PRECIO, nivel: "disponible" })),
      cabe_en_un_almacen: true,
      recojo: Object.values(TIENDAS).map(({ id }) => ({
        local_id: id,
        disponible: id !== TIENDAS.sinTodo.id,
      })),
    });
  }
  if (ruta === "/v1/locales") return respuestaLocales.parse({ locales: Object.values(TIENDAS) });
  if (ruta === "/v1/envio/cotizacion") {
    const { entrega } = solicitudCotizacionEnvio.parse(cuerpo);
    const motivo = entrega === "recojo" ? "recojo" : "monto";
    return respuestaCotizacionEnvio.parse({ envio: "0.00", motivo, plazo: null });
  }
  if (ruta === "/v1/pedidos" && req.method === "POST")
    return crearPedido(cuerpo, String(req.headers["idempotency-key"]));

  const [, numero = "", accion = ""] =
    /^\/v1\/pedidos\/(PW-\d{6})(\/pago|\/pago\/confirmar|\/puntos|\/puntos\/confirmar)?$/.exec(
      ruta,
    ) ?? [];
  const pedido = pedidos.get(numero);
  if (!pedido) return falla(404, "no_encontrado");
  if (accion.startsWith("/puntos")) return canjear(req, url, pedido, cuerpo);
  if (accion === "/pago/confirmar") {
    return respuestaConfirmarPago.parse(confirmar(numero, pedido, cuerpo));
  }
  if (accion === "/pago") {
    const cobrado = pedido.pago !== undefined && pedido.pago !== "devuelto";
    if (cobrado && ["esperando_pago", "vencido"].includes(pedido.estado)) {
      falla(409, "pago_recibido");
    }
    if (pedido.estado !== "esperando_pago") falla(409, `pedido_${pedido.estado}`);
    pedido.formularios++;
    return respuestaFormularioPago.parse({
      form_token: `sim-${randomUUID()}`,
      llave_publica: pedido.llavePublica ?? "simulador:llave-publica-de-prueba",
      monto: aPagar(pedido),
    });
  }
  return respuestaEstadoPedido.parse({
    numero,
    estado: pedido.estado,
    ...(pedido.estado === "pagado" ? { comprobante: "B004-00000001" } : {}),
    ...(pedido.pago ? { pago: { estado: pedido.pago } } : {}),
  });
}

createServer((req, res) => {
  const deLaTienda = req.url?.startsWith("/v1/") ?? false;
  if (deLaTienda && modo === "colgado") return;
  if (deLaTienda && modo === "apagado") {
    req.socket.destroy();
    return;
  }
  const seCorta = deLaTienda && modo === "pierde_respuesta";
  void responder(req)
    .then((cuerpo) => ({ status: 200, cuerpo }))
    .catch((error: unknown) => {
      if (error instanceof Fallo) return { status: error.status, cuerpo: error.cuerpo };
      console.error("ERP falso:", error);
      return { status: 422, cuerpo: { error: "solicitud_invalida", mensaje: "Fuera de contrato" } };
    })
    .then(({ status, cuerpo }) => {
      if (seCorta) return void req.socket.destroy();
      res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(cuerpo));
    });
}).listen(Number(process.env.PORT), "127.0.0.1");
