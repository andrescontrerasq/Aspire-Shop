import { and, desc, eq, sql } from "drizzle-orm";
import type { BaseDeDatos } from "@/db/cliente";
import { direcciones } from "@/db/esquema";
import type { DatosDireccion } from "./direccion";

// Direcciones de la cuenta. Toda función recibe el id de la cliente que sale de la sesión y lo
// pone en cada consulta: una cliente nunca alcanza una dirección de otra (ADR 0004 y 0007).

export const MAX_DIRECCIONES = 10;

export type Direccion = typeof direcciones.$inferSelect;
export type ResultadoAlta = { ok: true; id: string } | { ok: false; motivo: "limite" };

type Transaccion = Parameters<Parameters<BaseDeDatos["transaction"]>[0]>[0];

// Serializa las altas y cambios de una misma cliente (el límite y la predeterminada única se
// comprueban dentro de la transacción).
async function bloquearCliente(tx: Transaccion, clienteId: string) {
  await tx.execute(sql`select id from clientes_web where id = ${clienteId} for update`);
}

export async function listarDirecciones(db: BaseDeDatos, clienteId: string): Promise<Direccion[]> {
  return db
    .select()
    .from(direcciones)
    .where(eq(direcciones.clienteId, clienteId))
    .orderBy(desc(direcciones.predeterminada), desc(direcciones.creadoEn), desc(direcciones.id));
}

export async function crearDireccion(
  db: BaseDeDatos,
  clienteId: string,
  datos: DatosDireccion,
): Promise<ResultadoAlta> {
  return db.transaction(async (tx) => {
    await bloquearCliente(tx, clienteId);
    const existentes = await tx
      .select({ id: direcciones.id })
      .from(direcciones)
      .where(eq(direcciones.clienteId, clienteId));
    if (existentes.length >= MAX_DIRECCIONES) return { ok: false, motivo: "limite" } as const;

    const predeterminada = datos.predeterminada || existentes.length === 0;
    if (predeterminada) {
      await tx
        .update(direcciones)
        .set({ predeterminada: false })
        .where(and(eq(direcciones.clienteId, clienteId), eq(direcciones.predeterminada, true)));
    }
    const [fila] = await tx
      .insert(direcciones)
      .values({
        clienteId,
        destinatario: datos.destinatario,
        linea: datos.linea,
        referencia: datos.referencia,
        distrito: datos.distrito,
        provincia: datos.provincia,
        departamento: datos.departamento,
        ubigeo: datos.ubigeo,
        telefono: datos.telefono,
        predeterminada,
      })
      .returning({ id: direcciones.id });
    return { ok: true, id: fila!.id } as const;
  });
}

/** Devuelve `false` si la dirección no existe o no es de esta cliente. */
export async function actualizarDireccion(
  db: BaseDeDatos,
  clienteId: string,
  id: string,
  datos: DatosDireccion,
): Promise<boolean> {
  return db.transaction(async (tx) => {
    await bloquearCliente(tx, clienteId);
    if (datos.predeterminada) {
      const propia = await tx
        .select({ id: direcciones.id })
        .from(direcciones)
        .where(and(eq(direcciones.id, id), eq(direcciones.clienteId, clienteId)));
      if (propia.length === 0) return false;
      await tx
        .update(direcciones)
        .set({ predeterminada: false })
        .where(and(eq(direcciones.clienteId, clienteId), eq(direcciones.predeterminada, true)));
    }
    const filas = await tx
      .update(direcciones)
      .set({
        destinatario: datos.destinatario,
        linea: datos.linea,
        referencia: datos.referencia,
        distrito: datos.distrito,
        provincia: datos.provincia,
        departamento: datos.departamento,
        ubigeo: datos.ubigeo,
        telefono: datos.telefono,
        // Desmarcar desde el formulario no deja a la cliente sin predeterminada: solo se promueve.
        ...(datos.predeterminada ? { predeterminada: true } : {}),
        actualizadoEn: new Date(),
      })
      .where(and(eq(direcciones.id, id), eq(direcciones.clienteId, clienteId)))
      .returning({ id: direcciones.id });
    return filas.length > 0;
  });
}

/** Si borra la predeterminada, la más reciente de las que quedan pasa a serlo. */
export async function eliminarDireccion(
  db: BaseDeDatos,
  clienteId: string,
  id: string,
): Promise<boolean> {
  return db.transaction(async (tx) => {
    await bloquearCliente(tx, clienteId);
    const borradas = await tx
      .delete(direcciones)
      .where(and(eq(direcciones.id, id), eq(direcciones.clienteId, clienteId)))
      .returning({ predeterminada: direcciones.predeterminada });
    if (borradas.length === 0) return false;
    if (borradas[0]!.predeterminada) {
      const [siguiente] = await tx
        .select({ id: direcciones.id })
        .from(direcciones)
        .where(eq(direcciones.clienteId, clienteId))
        .orderBy(desc(direcciones.creadoEn), desc(direcciones.id))
        .limit(1);
      if (siguiente) {
        await tx
          .update(direcciones)
          .set({ predeterminada: true })
          .where(and(eq(direcciones.id, siguiente.id), eq(direcciones.clienteId, clienteId)));
      }
    }
    return true;
  });
}

export async function marcarPredeterminada(
  db: BaseDeDatos,
  clienteId: string,
  id: string,
): Promise<boolean> {
  return db.transaction(async (tx) => {
    await bloquearCliente(tx, clienteId);
    const propia = await tx
      .select({ id: direcciones.id })
      .from(direcciones)
      .where(and(eq(direcciones.id, id), eq(direcciones.clienteId, clienteId)));
    if (propia.length === 0) return false;
    await tx
      .update(direcciones)
      .set({ predeterminada: false })
      .where(and(eq(direcciones.clienteId, clienteId), eq(direcciones.predeterminada, true)));
    await tx
      .update(direcciones)
      .set({ predeterminada: true })
      .where(and(eq(direcciones.id, id), eq(direcciones.clienteId, clienteId)));
    return true;
  });
}

/** Una dirección propia, o `null` si no existe o es de otra cliente. */
export async function obtenerDireccion(
  db: BaseDeDatos,
  clienteId: string,
  id: string,
): Promise<Direccion | null> {
  const [fila] = await db
    .select()
    .from(direcciones)
    .where(and(eq(direcciones.id, id), eq(direcciones.clienteId, clienteId)));
  return fila ?? null;
}
