import { describe, expect, it } from "vitest";
import { leerCuerpoLimitado } from "./cuerpo";

const pedido = (cuerpo: BodyInit | null, cabeceras: Record<string, string> = {}) =>
  new Request("http://localhost/api/eventos", { method: "POST", body: cuerpo, headers: cabeceras });

describe("leerCuerpoLimitado", () => {
  it("lee un cuerpo dentro del límite", async () => {
    expect(await leerCuerpoLimitado(pedido("hola"), 10)).toEqual({ ok: true, texto: "hola" });
  });

  it("acepta exactamente el límite", async () => {
    expect(await leerCuerpoLimitado(pedido("1234567890"), 10)).toEqual({
      ok: true,
      texto: "1234567890",
    });
  });

  it("rechaza por Content-Length sin leer el cuerpo", async () => {
    const r = await leerCuerpoLimitado(pedido("x", { "content-length": "999" }), 10);
    expect(r).toEqual({ ok: false, motivo: "demasiado_grande" });
  });

  it("rechaza si el cuerpo real excede el límite aunque la cabecera mienta", async () => {
    const r = await leerCuerpoLimitado(pedido("x".repeat(50), { "content-length": "1" }), 10);
    expect(r).toEqual({ ok: false, motivo: "demasiado_grande" });
  });

  it("un pedido sin cuerpo da texto vacío", async () => {
    expect(await leerCuerpoLimitado(pedido(null), 10)).toEqual({ ok: true, texto: "" });
  });
});
