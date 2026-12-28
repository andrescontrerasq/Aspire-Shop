import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { crearConexion } from "@/db/cliente";
import { reconciliaciones } from "@/db/esquema";
import { revisarSalud } from "./salud";

const { db, cerrar } = crearConexion(process.env.DATABASE_URL ?? "", { maxConexiones: 1 });
const AHORA = new Date("2026-12-28T15:00:00Z");
const hace = (horas: number) => new Date(AHORA.getTime() - horas * 3_600_000);
const corrida = (horas: number) =>
  db.insert(reconciliaciones).values({
    fecha: "2026-12-28",
    corrioEn: hace(horas),
    terminadoEn: hace(horas),
    diferencias: {},
    informe: "registrado",
  });

beforeEach(async () => {
  await db.delete(reconciliaciones);
});
afterAll(cerrar);

describe("revisarSalud", () => {
  it("todo bien si la reconciliación corrió en las últimas 26 horas", async () => {
    await corrida(40);
    await corrida(25);
    expect(await revisarSalud(db, AHORA)).toEqual({ base: "ok", reconciliacion: "ok" });
  });
  it("avisa si no corrió a tiempo o nunca", async () => {
    expect(await revisarSalud(db, AHORA)).toEqual({ base: "ok", reconciliacion: "atrasada" });
    await corrida(27);
    expect(await revisarSalud(db, AHORA)).toEqual({ base: "ok", reconciliacion: "atrasada" });
  });
  it("con la base caída no lanza ni dice por qué", async () => {
    const caida = crearConexion("postgres://x:x@127.0.0.1:1/x", { maxConexiones: 1 });
    expect(await revisarSalud(caida.db, AHORA)).toEqual({
      base: "falla",
      reconciliacion: "desconocida",
    });
    await caida.cerrar();
  });
  it("si la base no contesta, no se queda esperando", async () => {
    const muda = { select: () => ({ from: () => new Promise(() => {}) }) };
    const salud = await revisarSalud(muda as never, AHORA, 50);
    expect(salud.base).toBe("falla");
  });
});
