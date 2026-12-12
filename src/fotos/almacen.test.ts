import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { claveDeFoto, crearAlmacenDeCarpeta, esClaveValida } from "./almacen";

const ID = "3f2b8a52-6c1d-4e5a-9b7e-0a1b2c3d4e5f";
const HASH = "a".repeat(64);

describe("claveDeFoto", () => {
  it("une el id y el hash: una foto nueva es un archivo nuevo", () => {
    expect(claveDeFoto(ID, HASH)).toBe(`${ID}-${HASH}.jpg`);
  });

  it("pasa el hash a minúsculas", () => {
    expect(claveDeFoto(ID, "A".repeat(64))).toBe(`${ID}-${HASH}.jpg`);
  });

  it("rechaza un id o un hash que no son lo que dicen", () => {
    expect(() => claveDeFoto("../../etc/passwd", HASH)).toThrow();
    expect(() => claveDeFoto(ID, "../x")).toThrow();
    expect(() => claveDeFoto(ID, "abc")).toThrow();
    expect(() => claveDeFoto(ID, "z".repeat(64))).toThrow();
  });
});

describe("esClaveValida", () => {
  it("solo acepta claves con la forma exacta", () => {
    expect(esClaveValida(claveDeFoto(ID, HASH))).toBe(true);
    for (const mala of [
      "",
      "../a.jpg",
      `${ID}-${HASH}.png`,
      `/${ID}-${HASH}.jpg`,
      `${ID}-${HASH}.jpg/..`,
      `${ID}-${HASH}.jpg\n`,
      `sub/${ID}-${HASH}.jpg`,
    ]) {
      expect(esClaveValida(mala), JSON.stringify(mala)).toBe(false);
    }
  });
});

describe("almacén de carpeta", () => {
  let carpeta = "";
  beforeEach(async () => {
    carpeta = await mkdtemp(path.join(tmpdir(), "fotos-tienda-"));
  });
  afterEach(async () => {
    await rm(carpeta, { recursive: true, force: true });
  });

  it("guarda, comprueba que existe y lee los mismos bytes", async () => {
    const almacen = crearAlmacenDeCarpeta(carpeta);
    const clave = claveDeFoto(ID, HASH);
    expect(await almacen.existe(clave)).toBe(false);
    await almacen.guardar(clave, new Uint8Array([1, 2, 3]));
    expect(await almacen.existe(clave)).toBe(true);
    expect([...(await almacen.leer(clave))!]).toEqual([1, 2, 3]);
  });

  it("leer una que no existe devuelve null", async () => {
    expect(await crearAlmacenDeCarpeta(carpeta).leer(claveDeFoto(ID, HASH))).toBeNull();
  });

  it("crea la carpeta si no existe", async () => {
    const almacen = crearAlmacenDeCarpeta(path.join(carpeta, "nueva", "fotos"));
    await almacen.guardar(claveDeFoto(ID, HASH), new Uint8Array([9]));
    expect(await almacen.existe(claveDeFoto(ID, HASH))).toBe(true);
  });

  it("guardar dos veces la misma clave no falla ni deja archivos temporales", async () => {
    const almacen = crearAlmacenDeCarpeta(carpeta);
    const clave = claveDeFoto(ID, HASH);
    await almacen.guardar(clave, new Uint8Array([1]));
    await almacen.guardar(clave, new Uint8Array([1]));
    expect(await readdir(carpeta)).toEqual([clave]);
  });

  it("rechaza claves que escapan de la carpeta", async () => {
    const almacen = crearAlmacenDeCarpeta(carpeta);
    await expect(almacen.guardar("../fuera.jpg", new Uint8Array([1]))).rejects.toThrow();
    await expect(almacen.leer("../fuera.jpg")).rejects.toThrow();
    await expect(almacen.existe("../fuera.jpg")).rejects.toThrow();
  });
});
