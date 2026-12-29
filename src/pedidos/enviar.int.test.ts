import { sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { anonimizarCuenta } from "@/cuentas/anonimizar";
import { crearConexion } from "@/db/cliente";
import {
  ErrorErp,
  type ClienteCheckout,
  type ErrorDeNegocio,
  type RespuestaPedidoCreado,
  type SolicitudPedido,
} from "@/reconciliacion/cliente-erp";
import { cancelarPedidoWeb, enviarPedido, type DatosPedido } from "./enviar";
import { pedidoPropio, pedidoVigente } from "./registro";

// Integración contra PostgreSQL real (ADR 0001): `pnpm db:up` y `pnpm db:migrate` antes.
// Registro del pedido web (pedido-web.md, reglas 6, 8 y 9). El ERP es un doble.

const { db, cerrar } = crearConexion(process.env.DATABASE_URL ?? "");

const ANA = "5b0f1c2d-3e4f-4a5b-8c6d-7e8f9a0b1c2d";
const LUIS = "6c1a2b3c-4d5e-4f6a-9b7c-8d9e0f1a2b3c";
const SKU = "3e1c6f4b-5a7d-4c9e-8f4a-0b8d6e5f4a3b";
const T0 = new Date("2026-12-25T15:00:00.000Z");
const enMinutos = (m: number) => new Date(T0.getTime() + m * 60_000);

const DATOS: DatosPedido = {
  lineas: [{ sku_id: SKU, cantidad: 1, precio_unitario_esperado: "199.90" }],
  cliente: {
    tipo_documento: "dni",
    numero_documento: "40123456",
    nombre: "Persona de Prueba",
    correo: "prueba@ejemplo.test",
    telefono: "987654321",
  },
  comprobante: { tipo: "boleta" },
  entrega: { tipo: "despacho", direccion: "Av. de Prueba 123", ubigeo: "150122" },
  costo_envio_esperado: "0.00",
  total_esperado: "199.90",
};

const creado = (numero = "PW-000001"): RespuestaPedidoCreado => ({
  pedido_id: numero,
  vence_en: "2026-12-25T15:30:00.000Z",
  lineas: [
    {
      sku_id: SKU,
      cantidad: 1,
      precio_unitario: "199.90",
      descuento: "0.00",
      total: "199.90",
      participa_cupon: false,
    },
  ],
  descuento: "0.00",
  envio: "0.00",
  motivo_envio: "monto",
  cupon_aplicado: false,
  total: "199.90",
});

type Respuesta = RespuestaPedidoCreado | ErrorDeNegocio | "sin_respuesta";

const sinRespuesta = () => new ErrorErp("El ERP no respondió.", null, true);

function erp(...respuestas: Respuesta[]) {
  const envios: Array<{ solicitud: SolicitudPedido; clave: string }> = [];
  const crearPedido: ClienteCheckout["crearPedido"] = (solicitud, clave) => {
    envios.push({ solicitud, clave });
    const r = respuestas.shift();
    if (!r || r === "sin_respuesta") return Promise.reject(sinRespuesta());
    return Promise.resolve("error" in r ? { ok: false, error: r } : { ok: true, datos: r });
  };
  return { cliente: { crearPedido }, envios };
}

const enviar = (
  cliente: Pick<ClienteCheckout, "crearPedido">,
  { datos = DATOS, ahora = T0, clienteId = ANA } = {},
) => enviarPedido({ db, erp: cliente, clienteId, datos, ahora });

async function filas(clienteId = ANA) {
  return db.execute<{
    pedido_tienda_id: string;
    estado: string;
    numero: string | null;
    huella_solicitud: string | null;
  }>(
    sql`select pedido_tienda_id, estado, numero, huella_solicitud from pedidos_web where cliente_id = ${clienteId} order by creado_en, pedido_tienda_id`,
  );
}

const PRECIO_CAMBIO: ErrorDeNegocio = { error: "precio_cambio", mensaje: "Cambió el precio" };

beforeEach(async () => {
  await db.execute(sql`truncate table clientes_web, verificaciones, limites_auth cascade`);
  for (const [id, correo] of [
    [ANA, "ana@example.com"],
    [LUIS, "luis@example.com"],
  ]) {
    await db.execute(
      sql`insert into clientes_web (id, nombre, correo, correo_verificado) values (${id}, 'Cliente', ${correo}, true)`,
    );
  }
});
afterAll(async () => {
  await cerrar();
});

const TIENDA = "0197a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6b";
const RECOJO: DatosPedido = { ...DATOS, entrega: { tipo: "recojo", local_id: TIENDA } };
const NO_ADMITE: ErrorDeNegocio = {
  error: "solicitud_invalida",
  mensaje: "Ese local no admite recojo.",
};

describe("enviarPedido con recojo", () => {
  const tiendaDe = async () => (await pedidoPropio(db, ANA, "PW-000001"))?.localRecojoId;

  it("RT-11: guarda la tienda que el ERP confirmó, también tras un reintento", async () => {
    const e = erp("sin_respuesta", creado());
    await enviar(e.cliente, { datos: RECOJO });
    await enviar(e.cliente, { datos: RECOJO, ahora: enMinutos(1) });
    expect(e.envios[1]).toEqual(e.envios[0]);
    expect(e.envios[0]!.solicitud.entrega).toEqual({ tipo: "recojo", local_id: TIENDA });
    expect(await tiendaDe()).toBe(TIENDA);
    expect(await filas()).toHaveLength(1);
  });

  it("un despacho no guarda tienda", async () => {
    await enviar(erp(creado()).cliente);
    expect(await tiendaDe()).toBeNull();
  });

  it("si el pedido ya existía con otra entrega, no afirma en qué tienda está", async () => {
    const existe: ErrorDeNegocio = {
      error: "pedido_ya_existe",
      mensaje: "Ese pedido ya existe.",
      detalle: { pedido_id: "PW-000001" },
    };
    const e = erp("sin_respuesta", existe);
    await enviar(e.cliente);
    await enviar(e.cliente, { datos: RECOJO, ahora: enMinutos(1) });
    expect(await tiendaDe()).toBeNull();
  });

  it("RT-08: tienda desactivada: rechazado, y con otra entrega va otra clave", async () => {
    const e = erp(NO_ADMITE, creado());
    await expect(enviar(e.cliente, { datos: RECOJO })).resolves.toEqual({
      estado: "rechazado",
      error: NO_ADMITE,
    });
    await expect(enviar(e.cliente)).resolves.toMatchObject({ estado: "creado" });
    expect(e.envios[1]!.clave).not.toBe(e.envios[0]!.clave);
  });
});

describe("enviarPedido", () => {
  it("arma la solicitud con la cuenta de la sesión y la fecha del consentimiento", async () => {
    const e = erp(creado());
    await expect(enviar(e.cliente)).resolves.toMatchObject({ estado: "creado" });
    const { solicitud } = e.envios[0]!;
    expect(solicitud.cliente.cliente_web_id).toBe(ANA);
    expect(solicitud.cliente.consentimiento).toEqual({ aceptado: true, en: T0.toISOString() });
    const [fila] = await filas();
    expect(fila).toMatchObject({
      pedido_tienda_id: solicitud.pedido_tienda_id,
      estado: "esperando_pago",
      numero: "PW-000001",
      huella_solicitud: null,
    });
  });

  it("sin respuesta, el nuevo intento repite clave y cuerpo exactos", async () => {
    const e = erp("sin_respuesta", creado());
    await expect(enviar(e.cliente)).resolves.toEqual({ estado: "sin_respuesta" });
    await enviar(e.cliente, { ahora: enMinutos(2) });
    expect(e.envios[1]).toEqual(e.envios[0]);
    expect(await filas()).toHaveLength(1);
  });

  it("si la clienta confirma un precio nuevo va otra clave con el mismo pedido", async () => {
    const e = erp(PRECIO_CAMBIO, creado());
    await expect(enviar(e.cliente)).resolves.toEqual({ estado: "rechazado", error: PRECIO_CAMBIO });
    await enviar(e.cliente, {
      datos: { ...DATOS, total_esperado: "209.90" },
      ahora: enMinutos(1),
    });
    expect(e.envios[1]!.clave).not.toBe(e.envios[0]!.clave);
    expect(e.envios[1]!.solicitud.pedido_tienda_id).toBe(e.envios[0]!.solicitud.pedido_tienda_id);
  });

  it("tras un rechazo, el mismo cuerpo también va con clave nueva", async () => {
    const e = erp({ error: "sin_stock", mensaje: "No hay stock" }, creado());
    await enviar(e.cliente);
    await enviar(e.cliente, { ahora: enMinutos(1) });
    expect(e.envios[1]!.clave).not.toBe(e.envios[0]!.clave);
  });

  it("si cambia algo sin haber habido respuesta, va otra clave", async () => {
    const e = erp("sin_respuesta", creado());
    await enviar(e.cliente);
    await enviar(e.cliente, {
      datos: {
        ...DATOS,
        entrega: { tipo: "despacho", direccion: "Jr. Otro 456", ubigeo: "150122" },
      },
    });
    expect(e.envios[1]!.clave).not.toBe(e.envios[0]!.clave);
    expect(e.envios[1]!.solicitud.pedido_tienda_id).toBe(e.envios[0]!.solicitud.pedido_tienda_id);
  });

  it("con un pedido vigente no crea otro", async () => {
    const e = erp(creado());
    await enviar(e.cliente);
    await expect(enviar(e.cliente, { ahora: enMinutos(29) })).resolves.toEqual({
      estado: "pedido_vigente",
      numero: "PW-000001",
      venceEn: enMinutos(30),
    });
    expect(e.envios).toHaveLength(1);
  });

  it("a los 30 minutos el anterior queda vencido y se crea uno nuevo", async () => {
    const e = erp(creado(), creado("PW-000002"));
    await enviar(e.cliente);
    await enviar(e.cliente, { ahora: enMinutos(30) });
    expect(e.envios[1]!.solicitud.pedido_tienda_id).not.toBe(
      e.envios[0]!.solicitud.pedido_tienda_id,
    );
    expect((await filas()).map((f) => f.estado)).toEqual(["vencido", "esperando_pago"]);
  });

  it("pedido_ya_existe deja registrado el número para poder cancelarlo", async () => {
    const error: ErrorDeNegocio = {
      error: "pedido_ya_existe",
      mensaje: "Ya existe",
      detalle: { pedido_id: "PW-000007" },
    };
    const e = erp(error);
    await expect(enviar(e.cliente)).resolves.toEqual({ estado: "rechazado", error });
    expect(await filas()).toMatchObject([{ estado: "esperando_pago", numero: "PW-000007" }]);
  });

  it("cada cuenta tiene su propio pedido", async () => {
    const e = erp(creado(), creado("PW-000002"));
    await enviar(e.cliente);
    await expect(enviar(e.cliente, { clienteId: LUIS })).resolves.toMatchObject({
      estado: "creado",
    });
  });

  it("dos envíos a la vez usan la misma clave", async () => {
    const e = erp(creado(), creado());
    await Promise.all([enviar(e.cliente), enviar(e.cliente)]);
    if (e.envios.length === 2) expect(e.envios[1]!.clave).toBe(e.envios[0]!.clave);
    expect(await filas()).toHaveLength(1);
  });

  it("la tabla no guarda documento ni dirección, y se borra con la cuenta", async () => {
    await enviar(erp("sin_respuesta").cliente);
    const [fila] = await db.execute<{ texto: string }>(
      sql`select row_to_json(p)::text as texto from pedidos_web p`,
    );
    expect(fila!.texto).not.toContain("40123456");
    expect(fila!.texto).not.toContain("Av. de Prueba");
    await db.transaction((tx) => anonimizarCuenta(tx, ANA));
    expect(await filas()).toHaveLength(0);
  });
});

describe("pedidoVigente", () => {
  it("devuelve el pedido reservado solo mientras no vence y a su dueña", async () => {
    await enviar(erp(creado()).cliente);
    await expect(pedidoVigente(db, ANA, enMinutos(29))).resolves.toEqual({
      numero: "PW-000001",
      venceEn: enMinutos(30),
    });
    await expect(pedidoVigente(db, ANA, enMinutos(30))).resolves.toBeNull();
    await expect(pedidoVigente(db, LUIS, T0)).resolves.toBeNull();
  });
});

describe("cancelarPedidoWeb", () => {
  function cancelador(respuesta: "cancelado" | "vencido" | ErrorDeNegocio | "sin_respuesta") {
    const llamadas: string[] = [];
    const cancelarPedido: ClienteCheckout["cancelarPedido"] = (numero) => {
      llamadas.push(numero);
      if (respuesta === "sin_respuesta") return Promise.reject(sinRespuesta());
      return Promise.resolve(
        typeof respuesta === "string"
          ? { ok: true, datos: { pedido_id: numero, estado: respuesta } }
          : { ok: false, error: respuesta },
      );
    };
    return { cliente: { cancelarPedido }, llamadas };
  }
  const cancelar = (cliente: Pick<ClienteCheckout, "cancelarPedido">, clienteId = ANA) =>
    cancelarPedidoWeb({ db, erp: cliente, clienteId, numero: "PW-000001", motivo: "abandono" });

  beforeEach(async () => {
    await enviar(erp(creado()).cliente);
  });

  it.each(["cancelado", "vencido"] as const)("guarda el estado %s del ERP", async (estado) => {
    await expect(cancelar(cancelador(estado).cliente)).resolves.toEqual({ estado });
    expect(await filas()).toMatchObject([{ estado }]);
  });

  it("no cancela el pedido de otra cuenta ni llama al ERP", async () => {
    const c = cancelador("cancelado");
    await expect(cancelar(c.cliente, LUIS)).resolves.toEqual({ estado: "no_encontrado" });
    expect(c.llamadas).toHaveLength(0);
  });

  it("sin respuesta no cambia el estado; si el ERP dice que ya se pagó, queda pagado", async () => {
    await expect(cancelar(cancelador("sin_respuesta").cliente)).resolves.toEqual({
      estado: "sin_respuesta",
    });
    expect(await filas()).toMatchObject([{ estado: "esperando_pago" }]);
    const error: ErrorDeNegocio = { error: "pedido_pagado", mensaje: "Ya se pagó" };
    await expect(cancelar(cancelador(error).cliente)).resolves.toEqual({
      estado: "rechazado",
      error,
    });
    expect(await filas()).toMatchObject([{ estado: "pagado" }]);
  });
});
