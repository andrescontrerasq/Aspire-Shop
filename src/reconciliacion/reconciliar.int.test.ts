import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { Evento } from "../../contratos/esquemas";
import { aplicarEvento } from "@/catalogo/aplicar";
import { crearConexion } from "@/db/cliente";
import { procesarEvento } from "@/eventos/procesar";
import { ErrorErp, type ClienteReconciliacion, type InformeReconciliacion } from "./cliente-erp";
import { reconciliar } from "./reconciliar";

// Integración contra PostgreSQL real (ADR 0001): `pnpm db:up` y `pnpm db:migrate` antes de correrla.

const { db, cerrar } = crearConexion(process.env.DATABASE_URL ?? "");

beforeEach(async () => {
  await db.execute(sql`truncate table
    eventos_procesados, versiones_entidad, producto_deportes, deportes, fotos_principales, skus,
    productos, precios_sku, disponibilidad_sku, categorias, marcas, reconciliaciones cascade`);
});

afterAll(async () => {
  await cerrar();
});

const filas = async (consulta: ReturnType<typeof sql>) => [...(await db.execute(consulta))];
const recibir = (evento: Evento) => procesarEvento(db, evento, aplicarEvento);

let secuencia = 1000;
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
    ocurrido_en: "2026-12-09T15:04:05.123Z",
    esquema: 1,
    datos,
  } as Evento;
}

const producto = (id: string, codigo: string, skuId: string, publicado = true) =>
  sobre("producto", id, {
    codigo,
    nombre: `Producto ${codigo}`,
    descripcion: null,
    subcategoria_id: randomUUID(),
    marca_id: null,
    grupo_tallas: null,
    publicado,
    deportes: [],
    publico: "unisex",
    publicado_desde: null,
    skus: [{ id: skuId, codigo: `${codigo}-U`, talla: null, color: null, activo: true }],
    fotos_principales: [],
    en_liquidacion: false,
  });
const precio = (skuId: string, monto: string, version?: string) =>
  sobre("precio", skuId, { precio: monto, precio_anterior: null }, version);
const nivel = (skuId: string, n: "disponible" | "ultimas" | "agotado") =>
  sobre("disponibilidad", skuId, { nivel: n });

/** ERP falso: sirve la instantánea en páginas de `porPagina` y guarda los informes. */
function erpFalso(items: Evento[], opciones: { porPagina?: number; informeFalla?: boolean } = {}) {
  const porPagina = opciones.porPagina ?? 2;
  const ordenados = [...items].sort((a, b) => (BigInt(a.version) < BigInt(b.version) ? -1 : 1));
  const informes: InformeReconciliacion[] = [];
  const cliente: ClienteReconciliacion = {
    pagina(cursor) {
      const desde = cursor === null ? 0n : BigInt(cursor);
      const resto = ordenados.filter((i) => BigInt(i.version) > desde);
      const pagina = resto.slice(0, porPagina);
      const ultima = pagina[pagina.length - 1];
      return Promise.resolve({
        items: pagina,
        siguiente: resto.length > porPagina && ultima ? ultima.version : null,
      });
    },
    informar(informe) {
      if (opciones.informeFalla) {
        return Promise.reject(new ErrorErp("El ERP no respondió.", null, true));
      }
      informes.push(informe);
      return Promise.resolve({ id: randomUUID(), estado: "registrado" as const });
    },
  };
  return { cliente, informes };
}

const A = { id: randomUUID(), sku: randomUUID() };
const B = { id: randomUUID(), sku: randomUUID() };
const ahora = () => new Date("2026-12-10T08:00:00.000Z"); // 03:00 en Lima

describe("reconciliar", () => {
  it("sin diferencias: la tienda ya tiene todo e informa ceros", async () => {
    const eventos = [producto(A.id, "A", A.sku), precio(A.sku, "59.90"), nivel(A.sku, "ultimas")];
    for (const e of eventos) await recibir(e);
    const { cliente, informes } = erpFalso(eventos);

    const r = await reconciliar(db, cliente, { ahora });

    expect(r.entidadesErp).toBe(3);
    expect(informes).toEqual([
      {
        fecha: "2026-12-10",
        corrio_en: "2026-12-10T08:00:00.000Z",
        diferencias: { producto: 0, precio: 0, disponibilidad: 0, tarifa_envio: 0 },
      },
    ]);
    const [corrida] = await filas(sql`select fecha::text, informe from reconciliaciones`);
    expect(corrida).toEqual({ fecha: "2026-12-10", informe: "registrado" });
  });

  it("un evento perdido (prueba de la W3) se detecta y se corrige", async () => {
    const prod = producto(A.id, "A", A.sku);
    const viejo = precio(A.sku, "59.90");
    const perdido = precio(A.sku, "49.90");
    for (const e of [prod, viejo]) await recibir(e);
    // `perdido` nunca llegó a la tienda; la instantánea trae lo vigente de cada entidad.
    const { cliente, informes } = erpFalso([prod, perdido]);

    await reconciliar(db, cliente, { ahora });

    const [fila] = await filas(sql`select precio::text from precios_sku`);
    expect(fila?.["precio"]).toBe("49.90");
    expect(informes[0]?.diferencias).toEqual({
      producto: 0,
      precio: 1,
      disponibilidad: 0,
      tarifa_envio: 0,
    });
  });

  it("lo que la tienda no tiene se aplica, en varias páginas", async () => {
    const eventos = [
      producto(A.id, "A", A.sku),
      precio(A.sku, "59.90"),
      nivel(A.sku, "disponible"),
      producto(B.id, "B", B.sku),
      precio(B.sku, "89.90"),
    ];
    const { cliente, informes } = erpFalso(eventos, { porPagina: 2 });

    await reconciliar(db, cliente, { ahora });

    expect(await filas(sql`select codigo from productos order by codigo`)).toEqual([
      { codigo: "A" },
      { codigo: "B" },
    ]);
    expect(informes[0]?.diferencias).toEqual({
      producto: 2,
      precio: 2,
      disponibilidad: 1,
      tarifa_envio: 0,
    });
  });

  it("oculta lo que el ERP ya no publica y lo cuenta una sola vez", async () => {
    // Lo huérfano es más viejo que la instantánea (versiones de una sola secuencia del ERP).
    const huerfanos = [producto(B.id, "B", B.sku), precio(B.sku, "89.90"), nivel(B.sku, "agotado")];
    const vigentes = [producto(A.id, "A", A.sku), precio(A.sku, "59.90")];
    for (const e of [...vigentes, ...huerfanos]) await recibir(e);

    const primera = erpFalso(vigentes);
    await reconciliar(db, primera.cliente, { ahora });

    const [b] = await filas(sql`select publicado from productos where codigo = 'B'`);
    expect(b?.["publicado"]).toBe(false);
    expect(await filas(sql`select 1 from precios_sku where sku_id = ${B.sku}`)).toHaveLength(0);
    expect(await filas(sql`select 1 from disponibilidad_sku`)).toHaveLength(0);
    expect(primera.informes[0]?.diferencias).toEqual({
      producto: 1,
      precio: 1,
      disponibilidad: 1,
      tarifa_envio: 0,
    });

    const segunda = erpFalso(vigentes);
    await reconciliar(db, segunda.cliente, { ahora });
    expect(segunda.informes[0]?.diferencias.producto).toBe(0);
  });

  it("si el ERP vuelve a publicar lo ocultado con la misma versión, vuelve a mostrarse", async () => {
    const eventoB = producto(B.id, "B", B.sku);
    await recibir(eventoB);
    await reconciliar(db, erpFalso([producto(A.id, "A", A.sku)]).cliente, { ahora });
    expect((await filas(sql`select publicado from productos where codigo = 'B'`))[0]).toEqual({
      publicado: false,
    });

    await reconciliar(db, erpFalso([eventoB]).cliente, { ahora });
    expect((await filas(sql`select publicado from productos where codigo = 'B'`))[0]).toEqual({
      publicado: true,
    });
  });

  it("nunca gana la copia de la tienda: una versión local mayor no se pisa", async () => {
    await recibir(precio(A.sku, "39.90"));
    const atrasado = precio(A.sku, "99.90", "1");
    const { cliente, informes } = erpFalso([atrasado]);
    await reconciliar(db, cliente, { ahora });
    const [fila] = await filas(sql`select precio::text from precios_sku`);
    expect(fila?.["precio"]).toBe("39.90");
    expect(informes[0]?.diferencias.precio).toBe(0);
  });

  it("no oculta lo que llegó en vivo con una versión más nueva que la instantánea", async () => {
    const instantanea = [producto(A.id, "A", A.sku, true)];
    const enVivo = producto(B.id, "B", B.sku, true);
    await recibir(instantanea[0] as Evento);
    await recibir(enVivo); // versión mayor que todo lo de la instantánea
    await reconciliar(db, erpFalso(instantanea).cliente, { ahora });
    const [b] = await filas(sql`select publicado from productos where codigo = 'B'`);
    expect(b?.["publicado"]).toBe(true);
  });

  it("una instantánea vacía con productos a la vista no vacía la tienda ni informa", async () => {
    await recibir(producto(A.id, "A", A.sku));
    const { cliente, informes } = erpFalso([]);
    await expect(reconciliar(db, cliente, { ahora })).rejects.toThrow(/vacía/);
    const [a] = await filas(sql`select publicado from productos`);
    expect(a?.["publicado"]).toBe(true);
    expect(informes).toHaveLength(0);
  });

  it("si el informe no llega al ERP, la corrida queda registrada como no informada", async () => {
    const { cliente } = erpFalso([producto(A.id, "A", A.sku)], { informeFalla: true });
    await expect(reconciliar(db, cliente, { ahora })).rejects.toThrow(ErrorErp);
    const [corrida] = await filas(sql`select informe from reconciliaciones`);
    expect(corrida?.["informe"]).toBe("no_informado");
  });

  it("un evento repetido por el canal normal después de reconciliar es un duplicado", async () => {
    const evento = precio(A.sku, "59.90");
    await reconciliar(db, erpFalso([evento]).cliente, { ahora });
    expect(await recibir(evento)).toBe("repetido");
  });
});
