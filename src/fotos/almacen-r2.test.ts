import { describe, expect, it, vi } from "vitest";
import { claveDeFoto } from "./almacen";
import { crearAlmacenDeR2 } from "./almacen-r2";

const ID = "3f2b8a52-6c1d-4e5a-9b7e-0a1b2c3d4e5f";
const CLAVE = claveDeFoto(ID, "a".repeat(64));
const CONFIG = {
  cuentaId: "cuenta123",
  bucket: "aspire-tienda-fotos",
  accessKeyId: "llave-de-prueba",
  secretAccessKey: "secreto-de-prueba-que-no-debe-salir",
};
const BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);

function conRespuesta(respuesta: Response) {
  const fetchSimulado = vi.fn((_peticion: Request) => Promise.resolve(respuesta));
  return { fetchSimulado, almacen: crearAlmacenDeR2({ ...CONFIG, fetch: fetchSimulado }) };
}
const peticionDe = (f: ReturnType<typeof vi.fn>) => f.mock.calls[0]![0] as Request;

describe("almacén de fotos en R2", () => {
  it("existe: HEAD al objeto, firmado, y responde según el estado", async () => {
    const { almacen, fetchSimulado } = conRespuesta(new Response(null, { status: 200 }));
    expect(await almacen.existe(CLAVE)).toBe(true);
    const p = peticionDe(fetchSimulado);
    expect(p.method).toBe("HEAD");
    expect(p.url).toBe(`https://cuenta123.r2.cloudflarestorage.com/aspire-tienda-fotos/${CLAVE}`);
    expect(p.headers.get("authorization")).toMatch(
      /^AWS4-HMAC-SHA256 Credential=llave-de-prueba\//,
    );
    expect(p.redirect).toBe("manual");
  });

  it("existe: 404 es false", async () => {
    const { almacen } = conRespuesta(new Response(null, { status: 404 }));
    expect(await almacen.existe(CLAVE)).toBe(false);
  });

  it("guardar: PUT con el tipo y la caché inmutable", async () => {
    const { almacen, fetchSimulado } = conRespuesta(new Response(null, { status: 200 }));
    await almacen.guardar(CLAVE, BYTES);
    const p = peticionDe(fetchSimulado);
    expect(p.method).toBe("PUT");
    expect(p.headers.get("content-type")).toBe("image/jpeg");
    expect(p.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
    expect(new Uint8Array(await p.arrayBuffer())).toEqual(BYTES);
  });

  it("leer: devuelve los bytes, y null si no existe", async () => {
    const hay = conRespuesta(new Response(BYTES, { status: 200 }));
    expect(await hay.almacen.leer(CLAVE)).toEqual(BYTES);
    expect(peticionDe(hay.fetchSimulado).method).toBe("GET");
    const noHay = conRespuesta(new Response(null, { status: 404 }));
    expect(await noHay.almacen.leer(CLAVE)).toBeNull();
  });

  it("un error del servicio lanza solo con el estado, sin URL ni llaves", async () => {
    const { almacen } = conRespuesta(new Response("detalle interno", { status: 503 }));
    const error = await almacen.guardar(CLAVE, BYTES).catch((e: Error) => e);
    expect(error).toBeInstanceOf(Error);
    const texto = `${(error as Error).message} ${(error as Error).stack}`;
    expect(texto).toContain("503");
    for (const secreto of [CONFIG.secretAccessKey, CONFIG.accessKeyId, CONFIG.cuentaId, ID]) {
      expect(texto).not.toContain(secreto);
    }
  });

  it("un error de red no filtra la URL ni las llaves", async () => {
    const fetchSimulado = vi.fn(() =>
      Promise.reject(
        new Error(`fallo en https://cuenta123.r2.cloudflarestorage.com ${CONFIG.secretAccessKey}`),
      ),
    );
    const almacen = crearAlmacenDeR2({ ...CONFIG, fetch: fetchSimulado });
    const error = (await almacen.leer(CLAVE).catch((e: Error) => e)) as Error;
    expect(error.message).not.toContain(CONFIG.secretAccessKey);
    expect(error.message).not.toContain("cuenta123");
  });

  it("una redirección se trata como error, no se sigue", async () => {
    const { almacen } = conRespuesta(
      new Response(null, { status: 302, headers: { location: "https://x.test" } }),
    );
    await expect(almacen.leer(CLAVE)).rejects.toThrow(/302/);
  });

  it("rechaza una clave inválida sin llamar a la red", async () => {
    const { almacen, fetchSimulado } = conRespuesta(new Response(null, { status: 200 }));
    for (const mala of ["../x.jpg", `sub/${CLAVE}`, ""]) {
      await expect(almacen.existe(mala)).rejects.toThrow();
      await expect(almacen.guardar(mala, BYTES)).rejects.toThrow();
      await expect(almacen.leer(mala)).rejects.toThrow();
    }
    expect(fetchSimulado).not.toHaveBeenCalled();
  });

  it("rechaza una configuración con cuenta o bucket que no son de confianza", () => {
    expect(() => crearAlmacenDeR2({ ...CONFIG, cuentaId: "a/b" })).toThrow();
    expect(() => crearAlmacenDeR2({ ...CONFIG, bucket: "../x" })).toThrow();
  });
});
