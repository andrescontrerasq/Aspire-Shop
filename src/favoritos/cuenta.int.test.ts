import { sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { crearConexion } from "@/db/cliente";
import { guardarFavoritos, listarFavoritos, quitarFavorito } from "./cuenta";
import { MAX_FAVORITOS } from "./lista";

// Integración contra PostgreSQL real (ADR 0001): `pnpm db:up` y `pnpm db:migrate` antes.
const { db, cerrar } = crearConexion(process.env.DATABASE_URL ?? "");

const ANA = "5b0f1c2d-3e4f-4a5b-8c6d-7e8f9a0b1c2d";
const LUIS = "6c1a2b3c-4d5e-4f6a-9b7c-8d9e0f1a2b3c";
const todos = () => true;
const llenos = Array.from({ length: MAX_FAVORITOS }, (_, i) => `P-${i}`);

beforeEach(async () => {
  await db.execute(sql`truncate table clientes_web cascade`);
  for (const [id, nombre] of [
    [ANA, "ana"],
    [LUIS, "luis"],
  ]) {
    await db.execute(
      sql`insert into clientes_web (id, nombre, correo, correo_verificado) values (${id}, ${nombre}, ${`${nombre}@example.com`}, true)`,
    );
  }
});
afterAll(async () => {
  await cerrar();
});

describe("favoritos de la cuenta", () => {
  it("el más reciente va primero; guardar otra vez no lo mueve ni lo repite", async () => {
    await guardarFavoritos(db, ANA, ["A"], todos);
    await guardarFavoritos(db, ANA, ["B"], todos);
    expect(await guardarFavoritos(db, ANA, ["A"], todos)).toEqual([]);
    expect(await listarFavoritos(db, ANA)).toEqual(["B", "A"]);
  });

  it("junta la lista del navegador con la de la cuenta, sin repetir y en su orden", async () => {
    await guardarFavoritos(db, ANA, ["A"], todos);
    expect(await guardarFavoritos(db, ANA, ["C", "A", "B"], todos)).toEqual([]);
    expect(await listarFavoritos(db, ANA)).toEqual(["C", "B", "A"]);
  });

  it("cada cuenta ve y quita solo lo suyo", async () => {
    await guardarFavoritos(db, ANA, ["A"], todos);
    await guardarFavoritos(db, LUIS, ["A", "B"], todos);
    await quitarFavorito(db, LUIS, "A");
    expect(await listarFavoritos(db, ANA)).toEqual(["A"]);
    expect(await listarFavoritos(db, LUIS)).toEqual(["B"]);
  });

  it("al llegar al máximo devuelve lo que no cupo, y conserva lo de la cuenta", async () => {
    await guardarFavoritos(db, ANA, llenos.slice(1), todos);
    expect(await guardarFavoritos(db, ANA, ["X", "Y"], todos)).toEqual(["Y"]);
    const lista = await listarFavoritos(db, ANA);
    expect(lista).toEqual(["X", ...llenos.slice(1)]);
  });

  it("si falta lugar, salen los retirados del catálogo", async () => {
    await guardarFavoritos(db, ANA, llenos, todos);
    expect(await guardarFavoritos(db, ANA, ["X"], (c) => c !== "P-3")).toEqual([]);
    const lista = await listarFavoritos(db, ANA);
    expect(lista).toHaveLength(MAX_FAVORITOS);
    expect(lista[0]).toBe("X");
    expect(lista).not.toContain("P-3");
  });

  it("dos altas a la vez no pasan el máximo", async () => {
    await guardarFavoritos(db, ANA, llenos.slice(1), todos);
    const sobran = await Promise.all(
      ["X", "Y"].map((codigo) => guardarFavoritos(db, ANA, [codigo], todos)),
    );
    expect(sobran.flat()).toHaveLength(1);
    expect(await listarFavoritos(db, ANA)).toHaveLength(MAX_FAVORITOS);
  });
});
