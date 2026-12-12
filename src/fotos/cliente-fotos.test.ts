import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { descargarFoto } from "./cliente-fotos";

const ID = "3f2b8a52-6c1d-4e5a-9b7e-0a1b2c3d4e5f";
const TOKEN = "t".repeat(40);
const BYTES = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 0xff, 0xd9]);
const HASH = createHash("sha256").update(BYTES).digest("hex");

const jpeg = (bytes: Uint8Array = BYTES, extra: Record<string, string> = {}) =>
  new Response(Buffer.from(bytes), {
    status: 200,
    headers: { "Content-Type": "image/jpeg", ETag: `"${HASH}"`, ...extra },
  });

function opciones(fetchImpl: typeof fetch, extra = {}) {
  return {
    url: "https://erp.example.pe/",
    token: TOKEN,
    fetch: fetchImpl,
    esperar: () => Promise.resolve(),
    ...extra,
  };
}

describe("descargarFoto", () => {
  it("baja la foto con el token y devuelve sus bytes", async () => {
    const fetchImpl = vi.fn(() => Promise.resolve(jpeg()));
    const r = await descargarFoto(opciones(fetchImpl), ID);
    expect(r).toEqual({ ok: true, bytes: BYTES });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`https://erp.example.pe/v1/fotos/${ID}`);
    expect((init.headers as Record<string, string>).authorization).toBe(`Bearer ${TOKEN}`);
    expect(init.redirect).toBe("error");
  });

  it("un 404 es «no encontrada» y no se reintenta", async () => {
    const fetchImpl = vi.fn(() => Promise.resolve(new Response("{}", { status: 404 })));
    const r = await descargarFoto(opciones(fetchImpl), ID);
    expect(r).toEqual({ ok: false, motivo: "no_encontrada" });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("reintenta ante un 503 y luego tiene éxito", async () => {
    const respuestas = [new Response("", { status: 503 }), jpeg()];
    const fetchImpl = vi.fn(() => Promise.resolve(respuestas.shift()!));
    const r = await descargarFoto(opciones(fetchImpl), ID);
    expect(r.ok).toBe(true);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("rinde después de los intentos y no revela la URL ni el token", async () => {
    const fetchImpl = vi.fn(() =>
      Promise.reject(new Error(`falló ${TOKEN} https://erp.example.pe`)),
    );
    const r = await descargarFoto(opciones(fetchImpl, { intentos: 3 }), ID);
    expect(r).toEqual({ ok: false, motivo: "error" });
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it("un 401 o 400 no se reintenta", async () => {
    for (const estado of [400, 401]) {
      const fetchImpl = vi.fn(() => Promise.resolve(new Response("", { status: estado })));
      const r = await descargarFoto(opciones(fetchImpl), ID);
      expect(r).toEqual({ ok: false, motivo: "error" });
      expect(fetchImpl).toHaveBeenCalledTimes(1);
    }
  });

  it("rechaza una respuesta que no es image/jpeg", async () => {
    const fetchImpl = () =>
      Promise.resolve(
        new Response("<html>", { status: 200, headers: { "Content-Type": "text/html" } }),
      );
    const r = await descargarFoto(opciones(fetchImpl), ID);
    expect(r).toEqual({ ok: false, motivo: "error" });
  });

  it("rechaza una respuesta demasiado grande, anunciada o no", async () => {
    const grande = new Uint8Array(1024);
    const anunciada = () => Promise.resolve(jpeg(grande, { "Content-Length": "999999999" }));
    expect(
      await descargarFoto(opciones(anunciada as unknown as typeof fetch, { maxBytes: 512 }), ID),
    ).toEqual({ ok: false, motivo: "error" });
    const real = () => Promise.resolve(jpeg(grande));
    expect(
      await descargarFoto(opciones(real as unknown as typeof fetch, { maxBytes: 512 }), ID),
    ).toEqual({ ok: false, motivo: "error" });
  });

  it("no acepta un id que no es un uuid", async () => {
    const fetchImpl = vi.fn();
    const r = await descargarFoto(opciones(fetchImpl), "../admin");
    expect(r).toEqual({ ok: false, motivo: "error" });
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
