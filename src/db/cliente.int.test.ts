import { sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { crearConexion } from "./cliente";

describe("crearConexion", () => {
  it("corta una consulta que pasa del tiempo máximo y la conexión sigue sirviendo", async () => {
    const { db, cerrar } = crearConexion(process.env.DATABASE_URL ?? "", {
      maxConexiones: 1,
      tiempoMaximoMs: 200,
    });
    try {
      await expect(db.execute(sql`select pg_sleep(5)`)).rejects.toMatchObject({
        cause: { code: "57014" },
      });
      await expect(db.execute(sql`select 1 as uno`)).resolves.toMatchObject([{ uno: 1 }]);
    } finally {
      await cerrar();
    }
  });

  it("sin tiempo máximo no pone límite (migraciones)", async () => {
    const { db, cerrar } = crearConexion(process.env.DATABASE_URL ?? "", { maxConexiones: 1 });
    try {
      const [fila] = await db.execute(sql`show statement_timeout`);
      expect(fila).toEqual({ statement_timeout: "0" });
    } finally {
      await cerrar();
    }
  });
});
