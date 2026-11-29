import { sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { crearConexion } from "@/db/cliente";
import { procesarEvento } from "@/eventos/procesar";
import { aplicarEvento } from "./aplicar";
import { PRODUCTOS_CATALOGO } from "./ejemplo";
import { leerCatalogo } from "./repositorio";
import { eventosDeEjemplo, sembrarCatalogoDeEjemplo } from "./sembrar";

// Integración contra PostgreSQL real (ADR 0001): `pnpm db:up` y `pnpm db:migrate` antes de correrla.

const { db, cerrar } = crearConexion(process.env.DATABASE_URL ?? "");
const AHORA = new Date("2026-12-10T12:00:00.000Z");

beforeEach(async () => {
  await sembrarCatalogoDeEjemplo(db, AHORA);
});

afterAll(async () => {
  await cerrar();
});

describe("leerCatalogo (copia local de los eventos del ERP)", () => {
  it("lee el catálogo sembrado: productos, SKUs con su nivel y deportes con productos", async () => {
    const catalogo = await leerCatalogo(db, AHORA);
    expect(catalogo.productos.map((p) => p.codigo)).toEqual(
      PRODUCTOS_CATALOGO.map((p) => p.codigo).sort(),
    );
    expect(catalogo.deportes.map((d) => d.slug)).toEqual(["futbol", "running", "training"]);
    const zapatilla = catalogo.productos.find((p) => p.codigo === "EJ-ZAP-001");
    expect(zapatilla?.skus.some((s) => s.nivel === "agotado")).toBe(true);
    expect(zapatilla?.skus.every((s) => s.precio === null)).toBe(true);
    expect(zapatilla?.etiqueta).toBe("nuevo");
  });

  it("un producto retirado de la web (publicado = false) deja de aparecer", async () => {
    const original = eventosDeEjemplo(AHORA).find(
      (e) => e.tipo === "producto" && e.datos.codigo === "EJ-PEL-004",
    );
    if (original?.tipo !== "producto") throw new Error("falta el evento de ejemplo");
    await procesarEvento(
      db,
      {
        ...original,
        id: "00000000-0000-4000-8000-0000000000aa",
        version: "1000",
        datos: { ...original.datos, publicado: false },
      },
      aplicarEvento,
    );
    const catalogo = await leerCatalogo(db, AHORA);
    expect(catalogo.productos.map((p) => p.codigo)).not.toContain("EJ-PEL-004");
    expect(catalogo.deportes.map((d) => d.slug)).not.toContain("futbol");
  });

  it("el precio y el precio anterior que manda el ERP llegan a la vista", async () => {
    const sku = eventosDeEjemplo(AHORA).find((e) => e.tipo === "disponibilidad");
    if (!sku) throw new Error("falta un SKU de ejemplo");
    await procesarEvento(
      db,
      {
        id: "00000000-0000-4000-8000-0000000000bb",
        tipo: "precio",
        entidad_id: sku.entidad_id,
        version: "1001",
        ocurrido_en: AHORA.toISOString(),
        esquema: 1,
        datos: { precio: "59.90", precio_anterior: "79.90" },
      },
      aplicarEvento,
    );
    const catalogo = await leerCatalogo(db, AHORA);
    const conPrecio = catalogo.productos.flatMap((p) => p.skus).find((s) => s.precio !== null);
    expect(conPrecio?.precio?.aTexto()).toBe("59.90");
    expect(conPrecio?.precioAnterior?.aTexto()).toBe("79.90");
    expect(catalogo.productos.some((p) => p.etiqueta === "oferta")).toBe(true);
  });

  it("sin eventos el catálogo está vacío (no inventa productos)", async () => {
    await db.execute(sql`truncate table productos cascade`);
    const catalogo = await leerCatalogo(db, AHORA);
    expect(catalogo.productos).toEqual([]);
    expect(catalogo.deportes).toEqual([]);
  });
});
