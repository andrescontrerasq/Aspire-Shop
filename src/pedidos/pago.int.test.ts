import { sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { crearConexion } from "@/db/cliente";
import {
  ErrorErp,
  type ClienteCheckout,
  type ErrorDeNegocio,
  type EstadoPedidoErp,
} from "@/reconciliacion/cliente-erp";
import { cancelarPedidoWeb } from "./enviar";
import { confirmarPagoWeb, consultarPedidoWeb, pedirFormularioDePago } from "./pago";
import { pagoPorAclarar, pedidoVigente, prepararIntento } from "./registro";

// Integración contra PostgreSQL real. Pago del pedido web (ERP: pago-web.md, secciones 3 a 5). El ERP
// es un doble: aquí se prueba lo que la tienda recuerda y muestra, nunca decide si algo está pagado.

const { db, cerrar } = crearConexion(process.env.DATABASE_URL ?? "");

const ANA = "5b0f1c2d-3e4f-4a5b-8c6d-7e8f9a0b1c2d";
const LUIS = "6c1a2b3c-4d5e-4f6a-9b7c-8d9e0f1a2b3c";
const NUMERO = "PW-000001";
const T0 = new Date("2026-12-25T15:00:00.000Z");
const enMinutos = (m: number) => new Date(T0.getTime() + m * 60_000);
const RESPUESTA = { "kr-answer": '{"orderStatus":"PAID"}', "kr-hash": "a".repeat(64) };
const FORMULARIO = { form_token: "tok", llave_publica: "llave", monto: "289.80" };

const caida = () => Promise.reject(new ErrorErp("El ERP no respondió.", null, true));
const error = (
  codigo: "pedido_vencido" | "pedido_cancelado" | "pedido_pagado" | "firma_invalida",
) => ({ error: codigo, mensaje: "m" }) satisfies ErrorDeNegocio;

type Doble = {
  formulario?: ErrorDeNegocio | "caida";
  confirmar?: "procesando" | "pagado" | "rechazado" | ErrorDeNegocio | "caida";
  estado?: EstadoPedidoErp["estado"] | "caida";
};

function erp(doble: Doble = {}) {
  const llamadas: string[] = [];
  const cliente: Pick<
    ClienteCheckout,
    "pedirFormularioPago" | "confirmarPago" | "consultarPedido" | "cancelarPedido"
  > = {
    pedirFormularioPago: () => {
      llamadas.push("formulario");
      if (doble.formulario === "caida") return caida();
      return Promise.resolve(
        doble.formulario ? { ok: false, error: doble.formulario } : { ok: true, datos: FORMULARIO },
      );
    },
    confirmarPago: () => {
      llamadas.push("confirmar");
      const r = doble.confirmar ?? "procesando";
      if (r === "caida") return caida();
      return Promise.resolve(
        typeof r === "string" ? { ok: true, datos: { estado: r } } : { ok: false, error: r },
      );
    },
    consultarPedido: (numero) => {
      llamadas.push("estado");
      const estado = doble.estado ?? "esperando_pago";
      if (estado === "caida") return caida();
      return Promise.resolve({
        numero,
        estado,
        ...(estado === "pagado" ? { comprobante: "B004-00000001" } : {}),
      });
    },
    cancelarPedido: (numero) => {
      llamadas.push("cancelar");
      return Promise.resolve({ ok: true, datos: { pedido_id: numero, estado: "cancelado" } });
    },
  };
  return { cliente, llamadas };
}

const base = (doble: Doble = {}, clienteId = ANA, ahora = T0) => ({
  db,
  erp: erp(doble).cliente,
  clienteId,
  numero: NUMERO,
  ahora,
});
const confirmar = (doble: Doble = {}, ahora = T0) =>
  confirmarPagoWeb({ ...base(doble, ANA, ahora), respuesta: RESPUESTA });

async function fila() {
  const [f] = await db.execute<{ estado: string; enviado: boolean }>(
    sql`select estado, pago_enviado_en is not null as enviado from pedidos_web where numero = ${NUMERO}`,
  );
  return f;
}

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
  await db.execute(
    sql`insert into pedidos_web (cliente_id, clave_idempotencia, consentimiento_en, numero, estado, vence_en, creado_en)
        values (${ANA}, gen_random_uuid(), ${T0.toISOString()}, ${NUMERO}, 'esperando_pago', ${enMinutos(30).toISOString()}, ${T0.toISOString()})`,
  );
});
afterAll(async () => {
  await cerrar();
});

describe("pedirFormularioDePago", () => {
  it("devuelve el formulario del ERP sin cambiar el pedido", async () => {
    await expect(pedirFormularioDePago(base())).resolves.toEqual({
      estado: "listo",
      formulario: FORMULARIO,
    });
    expect(await fila()).toEqual({ estado: "esperando_pago", enviado: false });
  });

  it.each([
    ["pedido_vencido", "vencido"],
    ["pedido_cancelado", "cancelado"],
    ["pedido_pagado", "pagado"],
  ] as const)("%s deja el pedido %s", async (codigo, estado) => {
    await expect(pedirFormularioDePago(base({ formulario: error(codigo) }))).resolves.toEqual({
      estado,
    });
    expect((await fila())?.estado).toBe(estado);
  });

  it("el pedido de otra cuenta no existe y no se llama al ERP", async () => {
    const doble = erp();
    await expect(
      pedirFormularioDePago({ ...base(), erp: doble.cliente, clienteId: LUIS }),
    ).resolves.toEqual({ estado: "no_encontrado" });
    expect(doble.llamadas).toEqual([]);
  });

  it("con un pago en proceso no da otro formulario", async () => {
    await confirmar();
    const doble = erp();
    await expect(pedirFormularioDePago({ ...base(), erp: doble.cliente })).resolves.toEqual({
      estado: "procesando",
    });
    expect(doble.llamadas).toEqual([]);
  });

  it("sin respuesta no cambia nada", async () => {
    await expect(pedirFormularioDePago(base({ formulario: "caida" }))).resolves.toEqual({
      estado: "sin_respuesta",
    });
    expect((await fila())?.estado).toBe("esperando_pago");
  });
});

describe("confirmarPagoWeb", () => {
  it("aprobado: queda en proceso, no pagado", async () => {
    await expect(confirmar()).resolves.toEqual({ estado: "procesando" });
    expect(await fila()).toEqual({ estado: "esperando_pago", enviado: true });
  });

  it("repetido: responde lo mismo y luego pagado, sin volver atrás", async () => {
    await confirmar();
    await expect(confirmar()).resolves.toEqual({ estado: "procesando" });
    await expect(confirmar({ confirmar: "pagado" })).resolves.toEqual({ estado: "pagado" });
    await confirmar();
    expect((await fila())?.estado).toBe("pagado");
  });

  it("rechazado: el pedido sigue reservado y se puede pagar otra vez", async () => {
    await expect(confirmar({ confirmar: "rechazado" })).resolves.toEqual({ estado: "rechazado" });
    expect(await fila()).toEqual({ estado: "esperando_pago", enviado: false });
    await expect(pedirFormularioDePago(base())).resolves.toMatchObject({ estado: "listo" });
  });

  it("un intento rechazado en otra pestaña no borra un pago aprobado", async () => {
    await confirmar();
    await confirmar({ confirmar: "rechazado" });
    expect((await fila())?.enviado).toBe(true);
  });

  it("firma inválida o ERP caído: no se da por enviado", async () => {
    await expect(confirmar({ confirmar: error("firma_invalida") })).resolves.toEqual({
      estado: "invalido",
    });
    await expect(confirmar({ confirmar: "caida" })).resolves.toEqual({ estado: "sin_respuesta" });
    expect((await fila())?.enviado).toBe(false);
  });

  it("no confirma el pedido de otra cuenta", async () => {
    await expect(confirmarPagoWeb({ ...base({}, LUIS), respuesta: RESPUESTA })).resolves.toEqual({
      estado: "no_encontrado",
    });
  });
});

describe("consultarPedidoWeb", () => {
  it("pagado trae el comprobante y queda guardado", async () => {
    await confirmar();
    await expect(consultarPedidoWeb(base({ estado: "pagado" }))).resolves.toEqual({
      estado: "pagado",
      comprobante: "B004-00000001",
    });
    expect((await fila())?.estado).toBe("pagado");
  });

  it.each(["pagado", "despachado", "cancelado"] as const)(
    "%s en un recojo dice en qué tienda",
    async (estado) => {
      const tienda = "0197a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6b";
      await db.execute(sql`update pedidos_web set local_recojo_id = ${tienda}`);
      await expect(consultarPedidoWeb(base({ estado }))).resolves.toMatchObject({
        estado,
        recojo: tienda,
      });
    },
  );

  it.each(["esperando_pago", "vencido"] as const)(
    "pago tardío: con el pago enviado y el ERP en %s, primero en proceso y luego en revisión",
    async (estado) => {
      await confirmar({}, enMinutos(31));
      const a = (ahora: Date) => consultarPedidoWeb(base({ estado }, ANA, ahora));
      await expect(a(enMinutos(31.5))).resolves.toEqual({ estado: "procesando" });
      await expect(a(enMinutos(32))).resolves.toEqual({ estado: "en_revision" });
    },
  );

  it("en revisión, pasa a pagado si el ERP lo confirma", async () => {
    await confirmar({}, enMinutos(31));
    await consultarPedidoWeb(base({ estado: "vencido" }, ANA, enMinutos(40)));
    await expect(
      consultarPedidoWeb(base({ estado: "pagado" }, ANA, enMinutos(41))),
    ).resolves.toMatchObject({ estado: "pagado" });
  });

  it.each(["vencido", "cancelado"] as const)(
    "%s con el pago abierto: no afirma que no hubo pago",
    async (estado) => {
      await pedirFormularioDePago(base());
      await expect(consultarPedidoWeb(base({ estado }))).resolves.toMatchObject({
        estado,
        pudoPagar: true,
      });
    },
  );

  it("pago tardío sin stock: el ERP canceló", async () => {
    await confirmar();
    await expect(consultarPedidoWeb(base({ estado: "cancelado" }))).resolves.toEqual({
      estado: "cancelado",
      conPago: true,
      pudoPagar: true,
    });
  });

  it("vencido sin pago", async () => {
    await expect(consultarPedidoWeb(base({ estado: "vencido" }))).resolves.toEqual({
      estado: "vencido",
      pudoPagar: false,
    });
    expect((await fila())?.estado).toBe("vencido");
  });

  it("un pedido vencido aquí pasa a pagado si el ERP lo confirma", async () => {
    await consultarPedidoWeb(base({ estado: "vencido" }));
    await consultarPedidoWeb(base({ estado: "pagado" }));
    expect((await fila())?.estado).toBe("pagado");
  });

  it("no muestra el pedido de otra cuenta", async () => {
    await expect(consultarPedidoWeb(base({}, LUIS))).resolves.toEqual({ estado: "no_encontrado" });
  });
});

describe("con un pago en proceso", () => {
  it("no se cancela ni se llama al ERP", async () => {
    await confirmar();
    const doble = erp();
    await expect(
      cancelarPedidoWeb({
        db,
        erp: doble.cliente,
        clienteId: ANA,
        numero: NUMERO,
        motivo: "abandono",
      }),
    ).resolves.toEqual({ estado: "pago_en_proceso" });
    expect(doble.llamadas).toEqual([]);
  });

  it("sigue siendo el pedido vigente tras vencer la reserva, y no se abre otro", async () => {
    await confirmar({}, enMinutos(29));
    const vigente = { numero: NUMERO, venceEn: enMinutos(30), pagoEnProceso: true };
    await expect(pedidoVigente(db, ANA, enMinutos(31))).resolves.toEqual(vigente);
    await expect(prepararIntento(db, ANA, {}, enMinutos(31))).resolves.toMatchObject({
      estado: "pedido_vigente",
      numero: NUMERO,
    });
  });

  it("a los 30 minutos de enviado deja de bloquear un pedido nuevo", async () => {
    await confirmar({}, enMinutos(29));
    await expect(pedidoVigente(db, ANA, enMinutos(59))).resolves.toBeNull();
    await expect(prepararIntento(db, ANA, {}, enMinutos(59))).resolves.toMatchObject({
      estado: "por_enviar",
    });
  });

  it("no guarda la respuesta de la pasarela", async () => {
    await confirmar();
    const [f] = await db.execute<{ texto: string }>(
      sql`select row_to_json(p)::text as texto from pedidos_web p`,
    );
    expect(f!.texto).not.toContain("orderStatus");
    expect(f!.texto).not.toContain("aaaaaaaa");
  });
});

describe("un pago por aclarar", () => {
  const SEGUNDO = "PW-000002";
  const reservarOtro = () =>
    db.execute(
      sql`insert into pedidos_web (cliente_id, clave_idempotencia, consentimiento_en, numero, estado, vence_en, creado_en)
          values (${ANA}, gen_random_uuid(), ${enMinutos(31).toISOString()}, ${SEGUNDO}, 'esperando_pago', ${enMinutos(61).toISOString()}, ${enMinutos(31).toISOString()})`,
    );

  it("venció con el pago abierto: se avisa hasta un día después", async () => {
    await pedirFormularioDePago(base());
    await expect(pagoPorAclarar(db, ANA, enMinutos(29))).resolves.toBeNull();
    const aviso = { numero: NUMERO, enviado: false };
    await expect(pagoPorAclarar(db, ANA, enMinutos(31))).resolves.toEqual(aviso);
    await expect(pagoPorAclarar(db, LUIS, enMinutos(31))).resolves.toBeNull();
    await expect(pagoPorAclarar(db, ANA, enMinutos(31 + 24 * 60))).resolves.toBeNull();
  });

  it("venció sin abrir el pago, o ya se pagó: no hay nada que aclarar", async () => {
    await expect(pagoPorAclarar(db, ANA, enMinutos(31))).resolves.toBeNull();
    await pedirFormularioDePago(base());
    await consultarPedidoWeb(base({ estado: "pagado" }));
    await expect(pagoPorAclarar(db, ANA, enMinutos(31))).resolves.toBeNull();
  });

  it("el pago tardío del primero no esconde el segundo pedido", async () => {
    await pedirFormularioDePago(base());
    await consultarPedidoWeb(base({ estado: "vencido" }));
    await reservarOtro();
    await confirmar({}, enMinutos(32));
    await expect(pedidoVigente(db, ANA, enMinutos(33))).resolves.toEqual({
      numero: SEGUNDO,
      venceEn: enMinutos(61),
    });
    await expect(pagoPorAclarar(db, ANA, enMinutos(33))).resolves.toEqual({
      numero: NUMERO,
      enviado: true,
    });
  });
});
