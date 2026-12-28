import { sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { crearConexion } from "@/db/cliente";
import { pedirFormularioDePago } from "@/pedidos/pago";
import { pedidoVigente, registrarCierre } from "@/pedidos/registro";
import { ErrorErp, type ClientePuntos, type ErrorDeNegocio } from "@/reconciliacion/cliente-erp";
import { confirmarCanje, pedirCanje, quitarCanje, soltarCanjeVigente } from "./canje";

// Integración contra PostgreSQL real. Canje de puntos en el pedido (ERP: puntos.md, sección 10). El
// ERP es un doble que recuerda la reserva: aquí se prueba el orden entre el canje y el pago.

const { db, cerrar } = crearConexion(process.env.DATABASE_URL ?? "");

const ANA = "5b0f1c2d-3e4f-4a5b-8c6d-7e8f9a0b1c2d";
const LUIS = "6c1a2b3c-4d5e-4f6a-9b7c-8d9e0f1a2b3c";
const NUMERO = "PW-000001";
const T0 = new Date("2026-12-25T15:00:00.000Z");
const enSegundos = (s: number) => new Date(T0.getTime() + s * 1000);
const CANJE = { puntos: 250, monto: "5.00", total: "105.00" };

const corte = () => Promise.reject(new ErrorErp("El ERP no respondió.", null, true));
const error = (codigo: "puntos_tope" | "puntos_codigo_incorrecto" | "pedido_no_editable") =>
  Promise.resolve({
    ok: false as const,
    error: { error: codigo, mensaje: "m" } satisfies ErrorDeNegocio,
  });

function erpFalso(cambios: Partial<ClientePuntos> = {}) {
  let reservado = false;
  const llamadas: string[] = [];
  const anotar =
    <A extends unknown[], R>(nombre: string, f: (...a: A) => R) =>
    (...a: A): R => {
      llamadas.push(nombre);
      return f(...a);
    };
  const base = {
    pedirCodigoDeCanje: ((_n, _c, puntos) =>
      Promise.resolve(
        reservado
          ? { ok: false, error: { error: "puntos_ya_canjeado", mensaje: "m" } }
          : { ok: true, datos: { enviado: true, correo: "a**@x.pe", puntos, monto: "5.00" } },
      )) as ClientePuntos["pedirCodigoDeCanje"],
    confirmarCodigoDeCanje: (() => {
      reservado = true;
      return Promise.resolve({
        ok: true,
        datos: { puntos: 250, monto: "5.00", total_a_pagar: "105.00" },
      });
    }) as ClientePuntos["confirmarCodigoDeCanje"],
    quitarCanje: (() => {
      reservado = false;
      return Promise.resolve({ ok: true, datos: { quitado: true } });
    }) as ClientePuntos["quitarCanje"],
    ...cambios,
  };
  return {
    llamadas,
    reservado: () => reservado,
    reservar: () => (reservado = true),
    pedirCodigoDeCanje: anotar("pedir", base.pedirCodigoDeCanje),
    confirmarCodigoDeCanje: anotar("confirmar", base.confirmarCodigoDeCanje),
    quitarCanje: anotar("quitar", base.quitarCanje),
    pedirFormularioPago: anotar("formulario", () =>
      Promise.resolve({
        ok: true as const,
        datos: { form_token: "t", llave_publica: "l", monto: reservado ? "105.00" : "110.00" },
      }),
    ),
  };
}
type Erp = ReturnType<typeof erpFalso>;

const ctx = (erp: Erp, clienteId = ANA, ahora = T0) => ({
  db,
  erp,
  clienteId,
  numero: NUMERO,
  ahora,
});
const confirmar = (erp: Erp) => confirmarCanje({ ...ctx(erp), codigo: "012345" });
const vigente = () => pedidoVigente(db, ANA, T0);

vi.spyOn(console, "error").mockImplementation(() => undefined);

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
        values (${ANA}, gen_random_uuid(), ${T0.toISOString()}, ${NUMERO}, 'esperando_pago', ${enSegundos(1800).toISOString()}, ${T0.toISOString()})`,
  );
});
afterAll(async () => {
  await cerrar();
});

describe("canje de puntos", () => {
  it("PT-45: con el código queda guardado lo que dijo el ERP y se paga ese total", async () => {
    const erp = erpFalso();
    await expect(pedirCanje({ ...ctx(erp), puntos: 250 })).resolves.toMatchObject({
      estado: "enviado",
      codigo: { correo: "a**@x.pe" },
    });
    expect((await vigente())?.canje).toBeUndefined();
    await expect(confirmar(erp)).resolves.toEqual({ estado: "aplicado", canje: CANJE });
    expect((await vigente())?.canje).toEqual(CANJE);
    await expect(pedirFormularioDePago(ctx(erp))).resolves.toMatchObject({
      estado: "listo",
      formulario: { monto: "105.00" },
    });
    expect(await vigente()).toMatchObject({ canje: CANJE, pagoAbierto: true });
  });

  it("quitarlo lo olvida; una falla del ERP lo conserva", async () => {
    const caido = erpFalso({ quitarCanje: corte });
    await confirmar(caido);
    await expect(quitarCanje(ctx(caido))).resolves.toEqual({ estado: "falla" });
    expect((await vigente())?.canje).toEqual(CANJE);
    await expect(quitarCanje(ctx(erpFalso()))).resolves.toEqual({ estado: "quitado" });
    expect((await vigente())?.canje).toBeUndefined();
  });

  it("repetir el código o pedir otro desde otra pestaña no suelta lo aplicado", async () => {
    const erp = erpFalso();
    await confirmar(erp);
    await expect(confirmar(erp)).resolves.toEqual({ estado: "aplicado", canje: CANJE });
    await expect(pedirCanje({ ...ctx(erp), puntos: 100 })).resolves.toMatchObject({
      estado: "rechazado",
      error: { error: "puntos_ya_canjeado" },
    });
    expect(erp.llamadas).toEqual(["confirmar", "pedir"]);
    expect((await vigente())?.canje).toEqual(CANJE);
  });

  it("un rechazo del ERP se devuelve con su mensaje y no guarda nada", async () => {
    const tope = erpFalso({ pedirCodigoDeCanje: () => error("puntos_tope") });
    await expect(pedirCanje({ ...ctx(tope), puntos: 5000 })).resolves.toMatchObject({
      estado: "rechazado",
      error: { error: "puntos_tope" },
    });
    const malo = erpFalso({ confirmarCodigoDeCanje: () => error("puntos_codigo_incorrecto") });
    await expect(confirmar(malo)).resolves.toMatchObject({ estado: "rechazado" });
    expect(malo.llamadas).toEqual(["confirmar"]);
    expect((await vigente())?.canje).toBeUndefined();
  });

  it("PT-46: el pedido de otra cuenta no existe y no se llama al ERP", async () => {
    const erp = erpFalso();
    await expect(pedirCanje({ ...ctx(erp, LUIS), puntos: 250 })).resolves.toEqual({
      estado: "no_encontrado",
    });
    await expect(quitarCanje(ctx(erp, LUIS))).resolves.toEqual({ estado: "no_encontrado" });
    expect(erp.llamadas).toEqual([]);
  });

  it("un pedido cerrado no admite canje, lo sepa la tienda o el ERP", async () => {
    const erp = erpFalso({ pedirCodigoDeCanje: () => error("pedido_no_editable") });
    await expect(pedirCanje({ ...ctx(erp), puntos: 250 })).resolves.toEqual({ estado: "cerrado" });
    await registrarCierre(db, ANA, NUMERO, "vencido");
    await expect(confirmar(erp)).resolves.toEqual({ estado: "cerrado" });
    expect(erp.llamadas).toEqual(["pedir"]);
  });

  it("al cerrarse el pedido no quedan los montos", async () => {
    await confirmar(erpFalso());
    await registrarCierre(db, ANA, NUMERO, "pagado");
    const [fila] = await db.execute(
      sql`select canje_puntos, canje_monto, canje_total from pedidos_web where numero = ${NUMERO}`,
    );
    expect(fila).toEqual({ canje_puntos: null, canje_monto: null, canje_total: null });
  });
});

describe("respuesta perdida al confirmar", () => {
  const reservaYCorta = () => {
    const erp: Erp = erpFalso({
      confirmarCodigoDeCanje: () => {
        erp.reservar();
        return corte();
      },
    });
    return erp;
  };

  it("suelta los puntos para volver a un estado conocido", async () => {
    const erp = reservaYCorta();
    await expect(confirmar(erp)).resolves.toEqual({ estado: "no_aplicado" });
    expect(erp.reservado()).toBe(false);
  });

  it("si tampoco se pueden soltar, lo dice; al pedir otro código se recupera sola", async () => {
    const caido: Erp = erpFalso({
      confirmarCodigoDeCanje: () => corte(),
      quitarCanje: corte,
    });
    await expect(confirmar(caido)).resolves.toEqual({ estado: "no_se_sabe" });

    const erp = erpFalso();
    erp.reservar();
    await expect(pedirCanje({ ...ctx(erp), puntos: 250 })).resolves.toMatchObject({
      estado: "enviado",
    });
    expect(erp.llamadas).toEqual(["pedir", "quitar", "pedir"]);
  });
});

describe("canje y pago a la vez", () => {
  it("con el pago abierto no se toca el canje, aunque el ERP no haya dado el formulario", async () => {
    const erp = erpFalso();
    await confirmar(erp);
    const caido = { ...erp, pedirFormularioPago: corte };
    await expect(pedirFormularioDePago(ctx(caido as unknown as Erp))).resolves.toEqual({
      estado: "sin_respuesta",
    });
    const antes = erp.llamadas.length;
    await expect(quitarCanje(ctx(erp))).resolves.toEqual({ estado: "pago_abierto" });
    await expect(pedirCanje({ ...ctx(erp), puntos: 250 })).resolves.toEqual({
      estado: "pago_abierto",
    });
    await expect(confirmar(erp)).resolves.toEqual({ estado: "pago_abierto" });
    expect(erp.llamadas).toHaveLength(antes);
  });

  it("mientras se confirma el canje no se abre el pago ni corre otro cambio", async () => {
    let seguir!: () => void;
    let empezo!: () => void;
    const empezado = new Promise<void>((r) => (empezo = r));
    const lento = erpFalso({
      confirmarCodigoDeCanje: () => {
        empezo();
        return new Promise((r) => {
          seguir = () =>
            r({ ok: true, datos: { puntos: 250, monto: "5.00", total_a_pagar: "105.00" } });
        });
      },
    });
    const enCurso = confirmar(lento);
    await empezado;
    const otro = erpFalso();
    await expect(pedirFormularioDePago(ctx(otro))).resolves.toEqual({ estado: "canje_en_curso" });
    await expect(quitarCanje(ctx(otro))).resolves.toEqual({ estado: "ocupado" });
    expect(otro.llamadas).toEqual([]);
    seguir();
    await expect(enCurso).resolves.toMatchObject({ estado: "aplicado" });
    await expect(pedirFormularioDePago(ctx(otro))).resolves.toMatchObject({ estado: "listo" });
  });

  it("pago y canje exactamente a la vez: gana uno solo", async () => {
    for (let i = 0; i < 15; i++) {
      await db.execute(
        sql`update pedidos_web set pago_abierto_en = null, canje_puntos = null, canje_monto = null, canje_total = null`,
      );
      const erp = erpFalso();
      const [canje, pago] = await Promise.all([confirmar(erp), pedirFormularioDePago(ctx(erp))]);
      if (pago.estado === "listo") {
        // El formulario nunca lleva un monto distinto del que quedó en el ERP.
        expect(pago.formulario.monto).toBe(erp.reservado() ? "105.00" : "110.00");
      } else {
        expect([canje.estado, pago.estado]).toEqual(["aplicado", "canje_en_curso"]);
      }
    }
  });

  it("un turno que quedó tomado por un corte vence solo", async () => {
    await db.execute(
      sql`update pedidos_web set canje_turno_hasta = ${enSegundos(60).toISOString()}`,
    );
    const erp = erpFalso();
    await expect(pedirFormularioDePago(ctx(erp))).resolves.toEqual({ estado: "canje_en_curso" });
    await expect(pedirFormularioDePago(ctx(erp, ANA, enSegundos(61)))).resolves.toMatchObject({
      estado: "listo",
    });
  });

  it("si el total del ERP no cuadra con lo guardado, la tienda olvida su copia", async () => {
    await confirmar(erpFalso());
    await pedirFormularioDePago(ctx(erpFalso()));
    expect((await vigente())?.canje).toBeUndefined();
  });
});

describe("soltarCanjeVigente (antes de quitar el vínculo)", () => {
  const soltar = (erp: Erp) => soltarCanjeVigente({ db, erp, clienteId: ANA, ahora: T0 });

  it("sin canje no llama al ERP; con canje lo quita", async () => {
    const erp = erpFalso();
    await expect(soltar(erp)).resolves.toBe(true);
    expect(erp.llamadas).toEqual([]);
    await confirmar(erp);
    await expect(soltar(erp)).resolves.toBe(true);
    expect(erp.reservado()).toBe(false);
  });

  it("si el ERP falla o el pago ya se abrió, avisa que siguen reservados", async () => {
    const erp = erpFalso({ quitarCanje: corte });
    await confirmar(erp);
    await expect(soltar(erp)).resolves.toBe(false);
    await pedirFormularioDePago(ctx(erp));
    await expect(soltar(erpFalso())).resolves.toBe(false);
  });
});
