import { randomInt, randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { conBase } from "./datos-cuentas";

// Datos de las e2e del pago: cada prueba usa su propio pedido, en la base y en el ERP falso.

export const PUERTO_TIENDA = Number(process.env.PORT ?? 3010) + 200;
/** Firma los eventos de prueba; solo vale para el servidor de estas e2e. */
export const SECRETO_EVENTOS_E2E = "e2e-secreto-de-eventos-solo-de-prueba-000000";
export const PUERTO_ERP = PUERTO_TIENDA + 1;
const CONTROL = `http://127.0.0.1:${PUERTO_ERP}/control`;

export const controlPedido = z.strictObject({
  total: z.string(),
  estado: z.enum(["esperando_pago", "pagado", "despachado", "vencido", "cancelado"]),
  /** En qué termina tras un cobro aprobado. */
  alPagar: z.enum(["esperando_pago", "pagado", "vencido", "cancelado"]),
  /** Un cobro aparte de la venta: `GET /v1/pedidos/{id}` lo dice y bloquea otro formulario. */
  pago: z.enum(["procesando", "en_revision", "devuelto", "atendido"]).optional(),
  caidasAlConfirmar: z.number().int(),
  llavePublica: z.string().optional(),
  /** Confirmar el canje reserva los puntos, pero responde 500 esta cantidad de veces. */
  caidasAlCanjear: z.number().int().optional(),
});
export type ControlPedido = z.infer<typeof controlPedido>;

const tienda = (n: number, nombre: string, horario: string | null) => ({
  id: `0197a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6${n}`,
  nombre,
  direccion: `Av. de Prueba ${n}00`,
  ubigeo: "150122",
  horario,
});
/** Las tiendas del ERP falso, cada una con su caso. */
export const TIENDAS = {
  completa: tienda(1, "Tienda Completa", "Lun a sáb de 10:00 a 20:00"),
  sinTodo: tienda(2, "Tienda Sin Todo", "Lun a dom de 11:00 a 21:00"),
  /** Dice que tiene todo, pero al confirmar ya no hay. */
  seAgota: tienda(3, "Tienda Se Agota", null),
  /** Se desactiva antes de confirmar. */
  seDesactiva: tienda(4, "Tienda Se Desactiva", null),
};

/** Un pedido ya reservado de esa cuenta. */
export async function sembrarPedido(
  clienteId: string,
  cambios: Partial<ControlPedido> = {},
): Promise<string> {
  const numero = `PW-${randomInt(100_000, 900_000)}`;
  const vence = new Date(Date.now() + 25 * 60_000).toISOString();
  await conBase((db) =>
    db.execute(
      sql`insert into pedidos_web (cliente_id, clave_idempotencia, consentimiento_en, numero, estado, vence_en)
          values (${clienteId}, ${randomUUID()}, now(), ${numero}, 'esperando_pago', ${vence})`,
    ),
  );
  await cambiarPedido(numero, cambios);
  return numero;
}

/** Adelanta el reloj de ese pedido en la tienda, como si hubieran pasado esos minutos. */
export async function pasarMinutos(numero: string, minutos: number) {
  await conBase((db) =>
    db.execute(
      sql`update pedidos_web set vence_en = vence_en - make_interval(mins => ${minutos}),
            pago_abierto_en = pago_abierto_en - make_interval(mins => ${minutos}),
            pago_enviado_en = pago_enviado_en - make_interval(mins => ${minutos})
          where numero = ${numero}`,
    ),
  );
}

export async function cambiarPedido(numero: string, cambios: Partial<ControlPedido>) {
  const control: ControlPedido = {
    total: "289.80",
    estado: "esperando_pago",
    alPagar: "pagado",
    caidasAlConfirmar: 0,
    ...cambios,
  };
  const r = await fetch(`${CONTROL}/${numero}`, { method: "PUT", body: JSON.stringify(control) });
  if (!r.ok) throw new Error(`El ERP falso respondió ${r.status}`);
}

/** `colgado`: no contesta. `pierde_respuesta`: hace lo pedido, pero la conexión se corta antes. */
export const modoErp = z.enum(["normal", "apagado", "colgado", "pierde_respuesta"]);

export async function modoDelErp(modo: z.infer<typeof modoErp>) {
  const r = await fetch(`${CONTROL}-modo`, { method: "PUT", body: JSON.stringify(modo) });
  if (!r.ok) throw new Error(`El ERP falso respondió ${r.status}`);
}

/** Cuántos pedidos distintos creó el ERP falso para esa cuenta. */
export async function pedidosCreados(clienteId: string): Promise<number> {
  const r = await fetch(`${CONTROL}-creados/${clienteId}`);
  return ((await r.json()) as { cuantos: number }).cuantos;
}

/** Los puntos reservados para ese pedido en el ERP falso. */
export async function puntosReservados(numero: string): Promise<number> {
  const r = await fetch(`${CONTROL}-canje/${numero}`);
  return ((await r.json()) as { puntos: number }).puntos;
}

/** Cuántos cobros distintos y formularios vio el ERP falso. */
export async function contarEnErp(numero: string) {
  const r = await fetch(`${CONTROL}/${numero}`);
  return (await r.json()) as { cobros: number; formularios: number };
}
