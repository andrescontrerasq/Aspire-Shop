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

describe("leerCatalogo: fotos principales", () => {
  const hash = "e".repeat(64);

  async function anunciarFoto(descargada: boolean) {
    const [producto] = await db.execute<{ id: string; codigo: string }>(
      sql`select id, codigo from productos where publicado = true order by codigo limit 1`,
    );
    const [color] = await db.execute<{ color_id: string }>(
      sql`select distinct color_id from skus where producto_id = ${producto!.id} and color_id is not null limit 1`,
    );
    const fotoId = "f0000000-0000-4000-8000-00000000abcd";
    await db.execute(sql`delete from fotos_principales where producto_id = ${producto!.id}`);
    await db.execute(
      sql`insert into fotos_principales (producto_id, color_id, foto_id, hash, ancho, alto)
          values (${producto!.id}, ${color?.color_id ?? null}, ${fotoId}, ${hash}, 1200, 1200)`,
    );
    await db.execute(sql`delete from fotos_en_tienda`);
    if (descargada) {
      await db.execute(
        sql`insert into fotos_en_tienda (foto_id, hash) values (${fotoId}, ${hash})`,
      );
    }
    return { codigo: producto!.codigo, fotoId };
  }

  it("una foto anunciada pero aún no descargada no aparece (nunca una imagen rota)", async () => {
    const { codigo } = await anunciarFoto(false);
    const producto = (await leerCatalogo(db, AHORA)).productos.find((p) => p.codigo === codigo)!;
    expect(producto.skus.some((s) => s.color.foto)).toBe(false);
  });

  it("una foto descargada llega a la vista con su clave de archivo", async () => {
    const { codigo, fotoId } = await anunciarFoto(true);
    const producto = (await leerCatalogo(db, AHORA)).productos.find((p) => p.codigo === codigo)!;
    const conFoto = producto.skus.filter((s) => s.color.foto);
    expect(conFoto.length).toBeGreaterThan(0);
    expect(conFoto[0]!.color.foto!.clave).toBe(`${fotoId}-${hash}.jpg`);
  });

  it("si el hash cambió, la foto vieja descargada ya no vale", async () => {
    const { codigo, fotoId } = await anunciarFoto(true);
    await db.execute(
      sql`update fotos_principales set hash = ${"d".repeat(64)} where foto_id = ${fotoId}`,
    );
    const producto = (await leerCatalogo(db, AHORA)).productos.find((p) => p.codigo === codigo)!;
    expect(producto.skus.some((s) => s.color.foto)).toBe(false);
  });
});
