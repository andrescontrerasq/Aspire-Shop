import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it, onTestFinished } from "vitest";
import { leerEntorno } from "@/config/entorno";
import { crearAlmacenDelEntorno } from "./almacen-del-entorno";

const CLAVE = `f2e2e2e2-0000-4000-8000-000000000001-${"a".repeat(64)}.jpg`;
const BASE = { DATABASE_URL: "postgres://t:t@localhost/t", SITE_URL: "http://localhost:3010" };

async function carpetaTemporal() {
  const carpeta = await mkdtemp(path.join(tmpdir(), "fotos-"));
  onTestFinished(() => rm(carpeta, { recursive: true }));
  return carpeta;
}

describe("almacén según la configuración", () => {
  it("con r2 guarda en el bucket y nada en la carpeta", async () => {
    const carpeta = await carpetaTemporal();
    const pedidas: string[] = [];
    const almacen = crearAlmacenDelEntorno(
      leerEntorno({
        ...BASE,
        FOTOS_ALMACEN: "r2",
        FOTOS_CARPETA: carpeta,
        R2_CUENTA_ID: "0".repeat(32),
        R2_BUCKET_FOTOS: "tienda-fotos",
        R2_ACCESS_KEY_ID: "llave",
        R2_SECRET_ACCESS_KEY: "secreta",
      }),
      (peticion) => {
        pedidas.push(`${peticion.method} ${new URL(peticion.url).pathname}`);
        return Promise.resolve(new Response(null, { status: 200 }));
      },
    );
    await almacen.guardar(CLAVE, new Uint8Array([1]));
    expect(pedidas).toEqual([`PUT /tienda-fotos/${CLAVE}`]);
    expect(await readdir(carpeta)).toEqual([]);
  });

  it("sin r2 guarda en la carpeta", async () => {
    const carpeta = await carpetaTemporal();
    const almacen = crearAlmacenDelEntorno(leerEntorno({ ...BASE, FOTOS_CARPETA: carpeta }));
    await almacen.guardar(CLAVE, new Uint8Array([1]));
    expect(await readdir(carpeta)).toEqual([CLAVE]);
  });
});
