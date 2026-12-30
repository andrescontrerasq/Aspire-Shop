import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Evento } from "../../contratos/esquemas";
import { aplicarEvento } from "@/catalogo/aplicar";
import { crearConexion } from "@/db/cliente";
import { procesarEvento } from "@/eventos/procesar";
import { ErrorErp, type EstadoPedidoErp } from "@/reconciliacion/cliente-erp";
import { reconciliar } from "@/reconciliacion/reconciliar";
import { enviarPedido, type DatosPedido } from "./enviar";
import { consultarPedidoWeb } from "./pago";
import { pagoPorAclarar, pedidoVigente } from "./registro";

// Integración contra PostgreSQL real (ADR 0001): `pnpm db:up` y `pnpm db:migrate` antes.
// Evento `pedido_anonimizado` (tienda.md 4.1; clientes.md 14.8, C30 y CA-42): la hija compró con su
// cuenta y el DNI de su mamá; la mamá pide el borrado y la cuenta de la hija sigue viva.

const { db, cerrar } = crearConexion(process.env.DATABASE_URL ?? "");

const HIJA = "5b0f1c2d-3e4f-4a5b-8c6d-7e8f9a0b1c2d";
const LUIS = "6c1a2b3c-4d5e-4f6a-9b7c-8d9e0f1a2b3c";
const TIENDA = "0197a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6b";
const T0 = new Date("2026-12-29T15:00:00.000Z");

const DATOS: DatosPedido = {
  lineas: [{ sku_id: randomUUID(), cantidad: 1, precio_unitario_esperado: "199.90" }],
  cliente: {
    tipo_documento: "dni",
    numero_documento: "40123456",
    nombre: "Mamá de Prueba",
    correo: "hija@example.com",
    telefono: "987654321",
  },
  comprobante: { tipo: "boleta" },
  entrega: { tipo: "despacho", direccion: "Av. de Prueba 123", ubigeo: "150122" },
  costo_envio_esperado: "0.00",
  total_esperado: "199.90",
};

const sinRespuesta = () => Promise.reject(new ErrorErp("El ERP no respondió.", null, true));

/** El ERP lo creó pero la respuesta se perdió: la fila conserva la huella de la solicitud. */
async function pedidoSinRespuesta(clienteId: string, numeroDocumento = "40123456") {
  await enviarPedido({
    db,
    erp: { crearPedido: sinRespuesta },
    clienteId,
    datos: { ...DATOS, cliente: { ...DATOS.cliente, numero_documento: numeroDocumento } },
    ahora: T0,
  });
  const [fila] = await db.execute<{ id: string }>(
    sql`select pedido_tienda_id as id from pedidos_web where cliente_id = ${clienteId} and estado = 'por_enviar'`,
  );
  return fila!.id;
}

/** Un pedido ya creado en el ERP, con todo lo que la tienda puede guardar de él. */
async function pedidoCerrado(clienteId: string, numero: string, estado = "vencido") {
  const id = randomUUID();
  await db.execute(sql`insert into pedidos_web
      (pedido_tienda_id, cliente_id, clave_idempotencia, huella_solicitud, consentimiento_en, numero,
       estado, vence_en, local_recojo_id, pago_abierto_en, canje_puntos, canje_monto, canje_total)
    values (${id}, ${clienteId}, ${randomUUID()}, 'huella', ${T0.toISOString()}, ${numero},
       ${estado}, ${T0.toISOString()}, ${TIENDA}, ${T0.toISOString()}, 100, 10.00, 189.90)`);
  return id;
}

type Fila = Record<string, unknown>;
async function pedido(id: string): Promise<Fila> {
  const [fila] = await db.execute<{ fila: Fila }>(
    sql`select to_jsonb(p) as fila from pedidos_web p where pedido_tienda_id = ${id}`,
  );
  return fila!.fila;
}

/** Todo lo de las cuentas y sus tablas, para comparar antes y después. */
async function cuentas() {
  const tablas = ["clientes_web", "sesiones_web", "direcciones", "perfiles_cliente"];
  const contenido: Record<string, unknown> = {};
  for (const tabla of tablas) {
    contenido[tabla] = await db.execute(
      sql`select to_jsonb(t) as fila from ${sql.identifier(tabla)} t order by to_jsonb(t)::text`,
    );
  }
  return contenido;
}

let secuencia = 0;
function anonimizado(entidadId: string, version = String(++secuencia)): Evento {
  return {
    id: randomUUID(),
    tipo: "pedido_anonimizado",
    entidad_id: entidadId,
    version,
    ocurrido_en: "2026-12-29T18:00:00.000Z",
    esquema: 1,
    datos: { anonimizado_en: "2026-12-29T18:00:00.000Z" },
  };
}
const recibir = (evento: Evento) => procesarEvento(db, evento, aplicarEvento);

beforeEach(async () => {
  await db.execute(sql`truncate table
    clientes_web, verificaciones, limites_auth, eventos_procesados, versiones_entidad cascade`);
  for (const [id, correo] of [
    [HIJA, "hija@example.com"],
    [LUIS, "luis@example.com"],
  ]) {
    await db.execute(
      sql`insert into clientes_web (id, nombre, correo, correo_verificado) values (${id}, 'Cliente', ${correo}, true)`,
    );
    await db.execute(
      sql`insert into sesiones_web (id, expira_en, token, cliente_id) values (${randomUUID()}, now() + interval '1 day', ${randomUUID()}, ${id})`,
    );
    await db.execute(
      sql`insert into direcciones (cliente_id, destinatario, linea, distrito, provincia, departamento, telefono, predeterminada)
          values (${id}, 'Cliente', 'Av. Arequipa 1234', 'Lince', 'Lima', 'Lima', '+51987654321', true)`,
    );
    await db.execute(
      sql`insert into perfiles_cliente (cliente_id, tipo_documento, numero_documento) values (${id}, 'dni', '12345678')`,
    );
  }
});
afterEach(() => {
  vi.restoreAllMocks();
});
afterAll(async () => {
  await cerrar();
});

describe("evento pedido_anonimizado", () => {
  it("borra la huella de los datos y conserva lo demás del pedido", async () => {
    const id = await pedidoCerrado(HIJA, "PW-000001");
    const antes = await pedido(id);
    expect(await recibir(anonimizado(id))).toBe("procesado");
    const despues = await pedido(id);
    expect(despues.huella_solicitud).toBeNull();
    expect({ ...despues, actualizado_en: null }).toEqual({
      ...antes,
      huella_solicitud: null,
      actualizado_en: null,
    });
  });

  it("CA-42: no toca la cuenta, sus datos ni los otros pedidos", async () => {
    const id = await pedidoSinRespuesta(HIJA);
    const otros = [
      await pedidoCerrado(HIJA, "PW-000002", "pagado"),
      await pedidoSinRespuesta(LUIS, "41234567"),
    ];
    const cuentasAntes = await cuentas();
    const otrosAntes = await Promise.all(otros.map(pedido));
    expect((await pedido(id)).huella_solicitud).not.toBeNull();

    expect(await recibir(anonimizado(id))).toBe("procesado");

    expect((await pedido(id)).huella_solicitud).toBeNull();
    expect(await cuentas()).toEqual(cuentasAntes);
    expect(await Promise.all(otros.map(pedido))).toEqual(otrosAntes);
  });

  it("repetido no cambia nada: el mismo id, otra versión o una versión vieja", async () => {
    const id = await pedidoCerrado(HIJA, "PW-000001");
    const evento = anonimizado(id, "10");
    expect(await recibir(evento)).toBe("procesado");
    const vacio = await pedido(id);
    expect(await recibir(evento)).toBe("repetido");
    expect(await recibir(anonimizado(id, "11"))).toBe("procesado");
    expect(await recibir(anonimizado(id, "9"))).toBe("ignorado");
    expect(await pedido(id)).toEqual(vacio);
  });

  it("con un pedido que no existe se acepta igual y no toca nada", async () => {
    const id = await pedidoCerrado(HIJA, "PW-000001");
    const antes = await pedido(id);
    expect(await recibir(anonimizado(randomUUID()))).toBe("procesado");
    expect(await pedido(id)).toEqual(antes);
  });

  it("si el aviso se perdió, la reconciliación nocturna borra igual", async () => {
    const id = await pedidoCerrado(HIJA, "PW-000001");
    const evento = anonimizado(id);
    const { diferencias } = await reconciliar(db, {
      pagina: () => Promise.resolve({ items: [evento], siguiente: null }),
      informar: () => Promise.resolve({ id: randomUUID(), estado: "registrado" }),
    });
    expect(diferencias.pedido_anonimizado).toBe(1);
    expect((await pedido(id)).huella_solicitud).toBeNull();
    expect(await recibir(evento)).toBe("repetido");
  });

  it("no escribe nada en los logs", async () => {
    const espias = (["log", "info", "warn", "error"] as const).map((m) =>
      vi.spyOn(console, m).mockImplementation(() => undefined),
    );
    await recibir(anonimizado(await pedidoSinRespuesta(HIJA)));
    for (const espia of espias) expect(espia).not.toHaveBeenCalled();
  });

  // Si se agrega una columna, decidir aquí si es un dato personal y, si lo es, vaciarla en el evento.
  it("la tabla del pedido no tiene otra columna con datos personales", async () => {
    const columnas = await db.execute<{ nombre: string }>(
      sql`select column_name as nombre from information_schema.columns
          where table_schema = 'public' and table_name = 'pedidos_web' order by 1`,
    );
    expect(columnas.map((c) => c.nombre)).toEqual([
      "actualizado_en",
      "canje_monto",
      "canje_puntos",
      "canje_total",
      "canje_turno_hasta",
      "clave_idempotencia",
      "cliente_id",
      "consentimiento_en",
      "creado_en",
      "estado",
      "huella_solicitud",
      "local_recojo_id",
      "numero",
      "pago_abierto_en",
      "pago_enviado_en",
      "pedido_tienda_id",
      "vence_en",
    ]);
  });
});

describe("lo que ve la dueña de la cuenta después del borrado", () => {
  const consultar = (estado: EstadoPedidoErp["estado"]) =>
    consultarPedidoWeb({
      db,
      erp: { consultarPedido: () => Promise.resolve({ numero: "PW-000001", estado }) },
      clienteId: HIJA,
      numero: "PW-000001",
      ahora: T0,
    });

  it("el seguimiento responde igual", async () => {
    const id = await pedidoCerrado(HIJA, "PW-000001");
    await recibir(anonimizado(id));
    expect(await consultar("vencido")).toEqual({ estado: "vencido", pudoPagar: true });
    expect(await consultar("despachado")).toEqual({ estado: "despachado", recojo: TIENDA });
    expect(await pagoPorAclarar(db, HIJA, new Date(T0.getTime() + 60_000))).toBeNull();
  });

  it("puede volver a comprar aunque aquel pedido quedara sin respuesta", async () => {
    const id = await pedidoSinRespuesta(HIJA);
    await recibir(anonimizado(id));
    expect(await pedidoVigente(db, HIJA, T0)).toBeNull();
    const resultado = await enviarPedido({
      db,
      erp: {
        crearPedido: (solicitud) => {
          // El mismo identificador: el ERP reconoce el pedido y no abre un segundo.
          expect(solicitud.pedido_tienda_id).toBe(id);
          return Promise.resolve({
            ok: false,
            error: {
              error: "pedido_ya_existe",
              mensaje: "Ya existe",
              detalle: { pedido_id: "PW-000001" },
            },
          });
        },
      },
      clienteId: HIJA,
      datos: DATOS,
      ahora: T0,
    });
    expect(resultado.estado).toBe("rechazado");
    expect(await pedido(id)).toMatchObject({ numero: "PW-000001", huella_solicitud: null });
  });
});
