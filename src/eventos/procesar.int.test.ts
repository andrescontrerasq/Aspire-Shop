import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { crearConexion } from "@/db/cliente";
import { procesarEvento } from "./procesar";
import type { Evento } from "../../contratos/esquemas";

// Prueba de integración contra PostgreSQL real (ADR 0001). Requiere `pnpm db:up` y
// `pnpm db:migrate` con DATABASE_URL apuntando a la base de pruebas.

const { db, cerrar } = crearConexion(process.env.DATABASE_URL ?? "");

beforeEach(async () => {
  await db.execute(sql`truncate table eventos_procesados, versiones_entidad, eventos_rechazados`);
});

afterAll(async () => {
  await cerrar();
});

function sobre(
  cambios: { entidad_id?: string; version?: string; tipo?: "precio" | "disponibilidad" } = {},
): Evento {
  const base = {
    id: randomUUID(),
    entidad_id: cambios.entidad_id ?? randomUUID(),
    version: cambios.version ?? "10",
    ocurrido_en: "2026-12-01T15:04:05.123Z",
    esquema: 1 as const,
  };
  return cambios.tipo === "disponibilidad"
    ? { ...base, tipo: "disponibilidad", datos: { nivel: "ultimas" } }
    : { ...base, tipo: "precio", datos: { precio: "59.90", precio_anterior: null } };
}

describe("procesarEvento (regla 7: idempotencia por id y version)", () => {
  it("procesa un evento nuevo y llama a aplicar una vez", async () => {
    const llamadas: string[] = [];
    const evento = sobre();
    const r = await procesarEvento(db, evento, (_tx, e) =>
      Promise.resolve(void llamadas.push(e.id)),
    );
    expect(r).toBe("procesado");
    expect(llamadas).toEqual([evento.id]);
  });

  it("un id repetido se responde como repetido y no vuelve a aplicar", async () => {
    let aplicados = 0;
    const evento = sobre();
    const aplicar = () => Promise.resolve(void aplicados++);
    expect(await procesarEvento(db, evento, aplicar)).toBe("procesado");
    expect(await procesarEvento(db, evento, aplicar)).toBe("repetido");
    expect(aplicados).toBe(1);
  });

  it("una versión menor o igual de la misma entidad se ignora (llegó tarde)", async () => {
    let aplicados = 0;
    const aplicar = () => Promise.resolve(void aplicados++);
    const entidad_id = randomUUID();
    expect(await procesarEvento(db, sobre({ entidad_id, version: "20" }), aplicar)).toBe(
      "procesado",
    );
    expect(await procesarEvento(db, sobre({ entidad_id, version: "19" }), aplicar)).toBe(
      "ignorado",
    );
    expect(await procesarEvento(db, sobre({ entidad_id, version: "20" }), aplicar)).toBe(
      "ignorado",
    );
    expect(await procesarEvento(db, sobre({ entidad_id, version: "21" }), aplicar)).toBe(
      "procesado",
    );
    expect(aplicados).toBe(2);
  });

  it("la versión es por (tipo, entidad): otra entidad o tipo no se pisa", async () => {
    const entidad_id = randomUUID();
    expect(await procesarEvento(db, sobre({ entidad_id, version: "50" }))).toBe("procesado");
    expect(await procesarEvento(db, sobre({ version: "1" }))).toBe("procesado");
    expect(
      await procesarEvento(db, sobre({ entidad_id, tipo: "disponibilidad", version: "1" })),
    ).toBe("procesado");
  });

  it("soporta versiones mayores que un entero de 32 bits", async () => {
    const entidad_id = randomUUID();
    expect(await procesarEvento(db, sobre({ entidad_id, version: "9007199254740993" }))).toBe(
      "procesado",
    );
    expect(await procesarEvento(db, sobre({ entidad_id, version: "9007199254740992" }))).toBe(
      "ignorado",
    );
  });

  it("dos entregas simultáneas del mismo evento: solo una se aplica", async () => {
    let aplicados = 0;
    const evento = sobre();
    const aplicar = () => Promise.resolve(void aplicados++);
    const resultados = await Promise.all([
      procesarEvento(db, evento, aplicar),
      procesarEvento(db, evento, aplicar),
      procesarEvento(db, evento, aplicar),
    ]);
    expect(resultados.filter((r) => r === "procesado")).toHaveLength(1);
    expect(aplicados).toBe(1);
  });

  it("dos versiones simultáneas de la misma entidad: queda la mayor", async () => {
    const entidad_id = randomUUID();
    await Promise.all([
      procesarEvento(db, sobre({ entidad_id, version: "30" })),
      procesarEvento(db, sobre({ entidad_id, version: "31" })),
    ]);
    const filas = await db.execute(sql`select version::text as v from versiones_entidad`);
    expect(filas.map((f) => f["v"])).toEqual(["31"]);
  });

  it("si aplicar falla, el evento no queda marcado y se puede reintentar", async () => {
    const evento = sobre();
    await expect(
      procesarEvento(db, evento, () => Promise.reject(new Error("falló"))),
    ).rejects.toThrow("falló");
    expect(await procesarEvento(db, evento)).toBe("procesado");
  });

  it("la base rechaza una versión no positiva", async () => {
    await expect(procesarEvento(db, sobre({ version: "0" }))).rejects.toThrow();
  });
});
