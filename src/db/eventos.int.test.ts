import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { crearConexion } from "./cliente";
import { registrarEventoSiEsNuevo } from "./eventos";

// Prueba de integración contra PostgreSQL real (ADR 0001). Requiere `pnpm db:up` y
// `pnpm db:migrate` con DATABASE_URL apuntando a la base de pruebas.

const { db, cerrar } = crearConexion(process.env.DATABASE_URL ?? "");

beforeEach(async () => {
  await db.execute(sql`truncate table eventos_procesados`);
});

afterAll(async () => {
  await cerrar();
});

describe("registrarEventoSiEsNuevo (regla 7: idempotencia por id)", () => {
  it("registra un evento nuevo", async () => {
    const nuevo = await registrarEventoSiEsNuevo(db, {
      id: randomUUID(),
      tipo: "precio.actualizado",
      version: 1,
    });
    expect(nuevo).toBe(true);
  });

  it("ignora un evento repetido sin fallar", async () => {
    const evento = { id: randomUUID(), tipo: "precio.actualizado", version: 3 };
    expect(await registrarEventoSiEsNuevo(db, evento)).toBe(true);
    expect(await registrarEventoSiEsNuevo(db, evento)).toBe(false);
  });

  it("dos entregas simultáneas del mismo evento: solo una se procesa", async () => {
    const evento = { id: randomUUID(), tipo: "stock.actualizado", version: 7 };
    const resultados = await Promise.all([
      registrarEventoSiEsNuevo(db, evento),
      registrarEventoSiEsNuevo(db, evento),
      registrarEventoSiEsNuevo(db, evento),
    ]);
    expect(resultados.filter(Boolean)).toHaveLength(1);
  });

  it("la base rechaza una versión no positiva", async () => {
    await expect(
      registrarEventoSiEsNuevo(db, { id: randomUUID(), tipo: "precio.actualizado", version: 0 }),
    ).rejects.toThrow();
  });
});
