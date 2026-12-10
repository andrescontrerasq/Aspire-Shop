import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { Evento } from "../../contratos/esquemas";
import { crearConexion } from "@/db/cliente";
import { procesarEvento } from "@/eventos/procesar";
import { aplicarEvento } from "./aplicar";

// Integración contra PostgreSQL real (ADR 0001): `pnpm db:up` y `pnpm db:migrate` antes de correrla.

const { db, cerrar } = crearConexion(process.env.DATABASE_URL ?? "");

beforeEach(async () => {
  await db.execute(sql`truncate table
    eventos_procesados, versiones_entidad, producto_deportes, deportes, fotos_principales, skus,
    productos, precios_sku, disponibilidad_sku, categorias, marcas cascade`);
});

afterAll(async () => {
  await cerrar();
});

let secuencia = 0;
function sobre<T extends Evento["tipo"]>(
  tipo: T,
  entidad_id: string,
  datos: Extract<Evento, { tipo: T }>["datos"],
  version = String(++secuencia),
): Evento {
  return {
    id: randomUUID(),
    tipo,
    entidad_id,
    version,
    ocurrido_en: "2026-12-01T15:04:05.123Z",
    esquema: 1,
    datos,
  } as Evento;
}

const aplicar = (evento: Evento) => procesarEvento(db, evento, aplicarEvento);
const filas = async (consulta: ReturnType<typeof sql>) => [...(await db.execute(consulta))];

const productoId = randomUUID();
const skuId = randomUUID();
const colorId = randomUUID();
const running = { id: randomUUID(), nombre: "Running" };
const training = { id: randomUUID(), nombre: "Training" };

function datosProducto(cambios: Record<string, unknown> = {}) {
  return {
    codigo: "ZAP-001",
    nombre: "Zapatilla running",
    descripcion: "Liviana.",
    subcategoria_id: randomUUID(),
    marca_id: null,
    grupo_tallas: "calzado-adulto",
    publicado: true,
    deportes: [running, training],
    publico: "unisex" as const,
    publicado_desde: "2026-11-29T15:04:05.123Z",
    skus: [
      {
        id: skuId,
        codigo: "ZAP-001-40-ROJ",
        talla: { nombre: "40", orden: 3 },
        color: { id: colorId, nombre: "Rojo", hex: "#D32F2F" },
        activo: true,
      },
    ],
    fotos_principales: [
      { color_id: colorId, id: randomUUID(), hash: "A".repeat(64), ancho: 1200, alto: 1200 },
    ],
    ...cambios,
  };
}

describe("aplicarEvento: producto", () => {
  it("guarda producto, SKUs, deportes y foto principal", async () => {
    expect(await aplicar(sobre("producto", productoId, datosProducto()))).toBe("procesado");

    const [producto] = await filas(
      sql`select codigo, publicado, publico, publicado_desde is not null as con_fecha from productos`,
    );
    expect(producto).toMatchObject({
      codigo: "ZAP-001",
      publicado: true,
      publico: "unisex",
      con_fecha: true,
    });
    const [sku] = await filas(sql`select codigo, talla_nombre, color_hex, activo from skus`);
    expect(sku).toMatchObject({
      codigo: "ZAP-001-40-ROJ",
      talla_nombre: "40",
      color_hex: "#D32F2F",
    });
    const nombres = await filas(
      sql`select d.nombre from producto_deportes pd join deportes d on d.id = pd.deporte_id order by d.nombre`,
    );
    expect(nombres.map((f) => f["nombre"])).toEqual(["Running", "Training"]);
    const [foto] = await filas(sql`select hash from fotos_principales`);
    expect(foto?.["hash"]).toBe("a".repeat(64));
  });

  it("un SKU sin talla ni color (un balón) se guarda con nulos", async () => {
    const datos = datosProducto({
      skus: [{ id: skuId, codigo: "BAL-001", talla: null, color: null, activo: true }],
      fotos_principales: [],
    });
    await aplicar(sobre("producto", productoId, datos));
    const [sku] = await filas(sql`select talla_nombre, color_id, color_hex from skus`);
    expect(sku).toEqual({ talla_nombre: null, color_id: null, color_hex: null });
  });

  it("la foto principal sin color (un balón) se guarda con color nulo y se reemplaza", async () => {
    const foto = (hash: string) => ({
      skus: [{ id: skuId, codigo: "BAL-001", talla: null, color: null, activo: true }],
      fotos_principales: [{ color_id: null, id: randomUUID(), hash, ancho: 800, alto: 800 }],
    });
    await aplicar(sobre("producto", productoId, datosProducto(foto("b".repeat(64)))));
    await aplicar(sobre("producto", productoId, datosProducto(foto("c".repeat(64)))));
    const fotos = await filas(sql`select color_id, hash from fotos_principales`);
    expect(fotos).toEqual([{ color_id: null, hash: "c".repeat(64) }]);
  });

  it("un evento nuevo reemplaza el estado: deportes, fotos y SKUs que ya no vienen", async () => {
    await aplicar(sobre("producto", productoId, datosProducto()));
    await aplicar(
      sobre(
        "producto",
        productoId,
        datosProducto({ deportes: [running], skus: [], fotos_principales: [] }),
      ),
    );
    expect(await filas(sql`select 1 from producto_deportes`)).toHaveLength(1);
    expect(await filas(sql`select 1 from fotos_principales`)).toHaveLength(0);
    // El SKU no se borra (un carrito puede tenerlo): queda inactivo.
    const [sku] = await filas(sql`select activo from skus`);
    expect(sku?.["activo"]).toBe(false);
  });

  it("retirar de la web deja el producto oculto, con su fecha de publicación", async () => {
    await aplicar(sobre("producto", productoId, datosProducto()));
    await aplicar(sobre("producto", productoId, datosProducto({ publicado: false })));
    const [producto] = await filas(sql`select publicado, publicado_desde from productos`);
    expect(producto?.["publicado"]).toBe(false);
    expect(producto?.["publicado_desde"]).not.toBeNull();
  });

  it("una versión vieja no pisa a la nueva (llegó tarde)", async () => {
    await aplicar(sobre("producto", productoId, datosProducto({ nombre: "Nuevo" }), "20"));
    expect(
      await aplicar(sobre("producto", productoId, datosProducto({ nombre: "Viejo" }), "19")),
    ).toBe("ignorado");
    const [producto] = await filas(sql`select nombre from productos`);
    expect(producto?.["nombre"]).toBe("Nuevo");
  });

  it("si falla a la mitad no queda nada a medias", async () => {
    // El mismo código de SKU en otro producto viola la unicidad: la transacción se revierte.
    const otro = datosProducto({
      codigo: "OTRO",
      skus: [
        { id: randomUUID(), codigo: "ZAP-001-40-ROJ", talla: null, color: null, activo: true },
      ],
      fotos_principales: [],
    });
    await aplicar(sobre("producto", randomUUID(), otro));
    const evento = sobre("producto", productoId, datosProducto());
    await expect(aplicar(evento)).rejects.toThrow();
    expect(await filas(sql`select 1 from productos where id = ${productoId}`)).toHaveLength(0);
    expect(await filas(sql`select 1 from eventos_procesados where id = ${evento.id}`)).toHaveLength(
      0,
    );
  });
});

describe("aplicarEvento: precio y disponibilidad", () => {
  it("llegan antes que el producto y se conservan (el orden no importa)", async () => {
    await aplicar(sobre("precio", skuId, { precio: "59.90", precio_anterior: "79.90" }));
    await aplicar(sobre("disponibilidad", skuId, { nivel: "ultimas" }));
    await aplicar(sobre("producto", productoId, datosProducto()));
    const [fila] = await filas(sql`
      select s.codigo, p.precio::text as precio, p.precio_anterior::text as anterior, d.nivel
      from skus s join precios_sku p on p.sku_id = s.id join disponibilidad_sku d on d.sku_id = s.id`);
    expect(fila).toEqual({
      codigo: "ZAP-001-40-ROJ",
      precio: "59.90",
      anterior: "79.90",
      nivel: "ultimas",
    });
  });

  it("guarda el precio anterior como nulo si no es mayor que el precio", async () => {
    await aplicar(sobre("precio", skuId, { precio: "59.90", precio_anterior: "59.90" }));
    const [fila] = await filas(sql`select precio_anterior from precios_sku`);
    expect(fila?.["precio_anterior"]).toBeNull();
  });

  it("un precio nuevo reemplaza al anterior y una oferta que termina limpia el tachado", async () => {
    await aplicar(sobre("precio", skuId, { precio: "59.90", precio_anterior: "79.90" }));
    await aplicar(sobre("precio", skuId, { precio: "79.90", precio_anterior: null }));
    const [fila] = await filas(
      sql`select precio::text as precio, precio_anterior from precios_sku`,
    );
    expect(fila).toEqual({ precio: "79.90", precio_anterior: null });
  });

  it("la disponibilidad cambia de nivel", async () => {
    await aplicar(sobre("disponibilidad", skuId, { nivel: "disponible" }));
    await aplicar(sobre("disponibilidad", skuId, { nivel: "agotado" }));
    const [fila] = await filas(sql`select nivel from disponibilidad_sku`);
    expect(fila?.["nivel"]).toBe("agotado");
  });
});

describe("aplicarEvento: categoría, marca y tarifa", () => {
  it("guarda y actualiza una categoría y una marca", async () => {
    const id = randomUUID();
    await aplicar(
      sobre("categoria", id, { nombre: "Calzado", padre_id: null, orden: 1, activo: true }),
    );
    await aplicar(
      sobre("categoria", id, { nombre: "Calzado", padre_id: null, orden: 2, activo: false }),
    );
    await aplicar(sobre("marca", id, { nombre: "Aspire", activo: true }));
    const [categoria] = await filas(sql`select orden, activo from categorias`);
    expect(categoria).toEqual({ orden: 2, activo: false });
    expect(await filas(sql`select 1 from marcas`)).toHaveLength(1);
  });

  it("una tarifa de envío se confirma sin guardar nada todavía", async () => {
    const evento = sobre("tarifa_envio", randomUUID(), {
      nombre: "Lima",
      tipo: "lima_callao",
      distritos: ["Miraflores"],
      departamento: null,
      tarifa: "10.00",
      envio_gratis_desde: null,
      plazo_dias_min: 1,
      plazo_dias_max: 2,
      activo: true,
    });
    expect(await aplicar(evento)).toBe("procesado");
  });
});
