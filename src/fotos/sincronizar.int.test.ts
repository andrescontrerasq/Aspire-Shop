import { createHash, randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { sql } from "drizzle-orm";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { crearConexion } from "@/db/cliente";
import { claveDeFoto, crearAlmacenDeCarpeta } from "./almacen";
import type { ResultadoDescarga } from "./cliente-fotos";
import { sincronizarFotos } from "./sincronizar";

// Integración contra PostgreSQL real (ADR 0001): `pnpm db:up` y `pnpm db:migrate` antes.
const { db, cerrar } = crearConexion(process.env.DATABASE_URL ?? "");

const jpeg = (marca: number) => Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, marca, marca, 0xff, 0xd9]);
const hashDe = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");

let carpeta = "";
beforeEach(async () => {
  carpeta = await mkdtemp(path.join(tmpdir(), "fotos-sync-"));
  await db.execute(sql`truncate table fotos_principales, fotos_en_tienda, productos cascade`);
});
afterEach(async () => {
  await rm(carpeta, { recursive: true, force: true });
});
afterAll(async () => {
  await cerrar();
});

async function foto(bytes: Uint8Array, hashAnunciado = hashDe(bytes)) {
  const productoId = randomUUID();
  const fotoId = randomUUID();
  await db.execute(
    sql`insert into productos (id, codigo, nombre, subcategoria_id, publicado, publico)
        values (${productoId}, ${`P-${productoId.slice(0, 8)}`}, 'Zapatilla', ${randomUUID()}, true, 'unisex')`,
  );
  await db.execute(
    sql`insert into fotos_principales (producto_id, color_id, foto_id, hash, ancho, alto)
        values (${productoId}, null, ${fotoId}, ${hashAnunciado}, 1200, 1200)`,
  );
  return { fotoId, hash: hashAnunciado, bytes };
}

function servidor(fotos: Map<string, ResultadoDescarga>) {
  return vi.fn((id: string) =>
    Promise.resolve(fotos.get(id) ?? { ok: false as const, motivo: "no_encontrada" as const }),
  );
}

const anotadas = async () =>
  (await db.execute<{ foto_id: string }>(sql`select foto_id from fotos_en_tienda`)).map(
    (f) => f.foto_id,
  );

describe("sincronizarFotos", () => {
  it("descarga las que faltan, las guarda con su clave y no repite lo que ya está", async () => {
    const a = await foto(jpeg(1));
    const b = await foto(jpeg(2));
    const almacen = crearAlmacenDeCarpeta(carpeta);
    const descargar = servidor(
      new Map([
        [a.fotoId, { ok: true, bytes: a.bytes }],
        [b.fotoId, { ok: true, bytes: b.bytes }],
      ]),
    );

    expect(await sincronizarFotos({ db, almacen, descargar })).toEqual({
      descargadas: 2,
      yaEstaban: 0,
      noEncontradas: 0,
      fallidas: 0,
    });
    expect([...(await almacen.leer(claveDeFoto(a.fotoId, a.hash)))!]).toEqual([...a.bytes]);

    const otraVez = await sincronizarFotos({ db, almacen, descargar });
    expect(otraVez).toEqual({ descargadas: 0, yaEstaban: 2, noEncontradas: 0, fallidas: 0 });
    expect(descargar).toHaveBeenCalledTimes(2);
  });

  it("solo anota como disponibles las que están en el almacén (las descargadas y las que ya estaban)", async () => {
    const nueva = await foto(jpeg(10));
    const previa = await foto(jpeg(11));
    const rota = await foto(jpeg(12));
    const almacen = crearAlmacenDeCarpeta(carpeta);
    await almacen.guardar(claveDeFoto(previa.fotoId, previa.hash), previa.bytes);
    const descargar = servidor(
      new Map<string, ResultadoDescarga>([
        [nueva.fotoId, { ok: true, bytes: nueva.bytes }],
        [rota.fotoId, { ok: false, motivo: "error" }],
      ]),
    );
    await sincronizarFotos({ db, almacen, descargar });
    expect((await anotadas()).sort()).toEqual([nueva.fotoId, previa.fotoId].sort());
    // Repetir no duplica ni falla.
    await sincronizarFotos({ db, almacen, descargar });
    expect(await anotadas()).toHaveLength(2);
  });

  it("si el hash no coincide con lo descargado, no lo guarda", async () => {
    const mala = await foto(jpeg(3), "b".repeat(64));
    const almacen = crearAlmacenDeCarpeta(carpeta);
    const descargar = servidor(new Map([[mala.fotoId, { ok: true, bytes: jpeg(3) }]]));
    expect(await sincronizarFotos({ db, almacen, descargar })).toMatchObject({
      descargadas: 0,
      fallidas: 1,
    });
    expect(await almacen.existe(claveDeFoto(mala.fotoId, mala.hash))).toBe(false);
  });

  it("si lo descargado no es un JPEG, no lo guarda aunque el hash coincida", async () => {
    const pdf = new TextEncoder().encode("%PDF-1.7 no soy una foto");
    const f = await foto(pdf);
    const almacen = crearAlmacenDeCarpeta(carpeta);
    const descargar = servidor(new Map([[f.fotoId, { ok: true, bytes: pdf }]]));
    expect(await sincronizarFotos({ db, almacen, descargar })).toMatchObject({ fallidas: 1 });
    expect(await almacen.existe(claveDeFoto(f.fotoId, f.hash))).toBe(false);
  });

  it("una que falla o no existe no frena a las demás, y se reintenta en la próxima corrida", async () => {
    const buena = await foto(jpeg(4));
    const ausente = await foto(jpeg(5));
    const caida = await foto(jpeg(6));
    const almacen = crearAlmacenDeCarpeta(carpeta);
    const respuestas = new Map<string, ResultadoDescarga>([
      [buena.fotoId, { ok: true, bytes: buena.bytes }],
      [ausente.fotoId, { ok: false, motivo: "no_encontrada" }],
      [caida.fotoId, { ok: false, motivo: "error" }],
    ]);
    expect(await sincronizarFotos({ db, almacen, descargar: servidor(respuestas) })).toEqual({
      descargadas: 1,
      yaEstaban: 0,
      noEncontradas: 1,
      fallidas: 1,
    });

    respuestas.set(caida.fotoId, { ok: true, bytes: caida.bytes });
    expect(await sincronizarFotos({ db, almacen, descargar: servidor(respuestas) })).toMatchObject({
      descargadas: 1,
      yaEstaban: 1,
      noEncontradas: 1,
    });
  });

  it("un error del descargador o del almacén cuenta como fallo y no lanza", async () => {
    const f = await foto(jpeg(7));
    const almacen = crearAlmacenDeCarpeta(carpeta);
    const lanza = vi.fn(() => Promise.reject(new Error("token secreto en el mensaje")));
    await expect(sincronizarFotos({ db, almacen, descargar: lanza })).resolves.toMatchObject({
      fallidas: 1,
    });
    void f;
  });

  it("sin fotos conocidas no hace nada", async () => {
    const descargar = servidor(new Map());
    expect(
      await sincronizarFotos({ db, almacen: crearAlmacenDeCarpeta(carpeta), descargar }),
    ).toEqual({ descargadas: 0, yaEstaban: 0, noEncontradas: 0, fallidas: 0 });
    expect(descargar).not.toHaveBeenCalled();
  });

  it("la misma foto en varios colores o productos se descarga una sola vez", async () => {
    const f = await foto(jpeg(8));
    const otroProducto = randomUUID();
    await db.execute(
      sql`insert into productos (id, codigo, nombre, subcategoria_id, publicado, publico)
          values (${otroProducto}, 'P-OTRO', 'Otra', ${randomUUID()}, true, 'unisex')`,
    );
    await db.execute(
      sql`insert into fotos_principales (producto_id, color_id, foto_id, hash, ancho, alto)
          values (${otroProducto}, null, ${f.fotoId}, ${f.hash}, 1200, 1200)`,
    );
    const descargar = servidor(new Map([[f.fotoId, { ok: true, bytes: f.bytes }]]));
    await sincronizarFotos({ db, almacen: crearAlmacenDeCarpeta(carpeta), descargar });
    expect(descargar).toHaveBeenCalledTimes(1);
  });
});
