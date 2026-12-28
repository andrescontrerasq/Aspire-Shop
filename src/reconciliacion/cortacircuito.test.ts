import { describe, expect, it, vi } from "vitest";
import { ErrorErp } from "./cliente-erp";
import { crearCortacircuito } from "./cortacircuito";

const caida = () => Promise.reject(new ErrorErp("El ERP no respondió.", null, true));
const conEstado = (estado: number) => () => Promise.reject(new ErrorErp("m", estado, true));

function armar() {
  let ahora = 0;
  const corta = crearCortacircuito({ fallosSeguidos: 3, pausaMs: 30_000, ahora: () => ahora });
  return { corta, avanzar: (ms: number) => (ahora += ms) };
}
const fallar = async (corta: ReturnType<typeof crearCortacircuito>, veces: number, f = caida) => {
  for (let i = 0; i < veces; i++) await expect(corta.ejecutar(f)).rejects.toThrow(ErrorErp);
};

describe("crearCortacircuito", () => {
  it("tras 3 fallas seguidas deja de llamar al ERP durante 30 segundos", async () => {
    const { corta, avanzar } = armar();
    await fallar(corta, 3);
    const llamada = vi.fn(() => Promise.resolve("ok"));
    avanzar(29_999);
    await expect(corta.ejecutar(llamada)).rejects.toMatchObject({ estado: null });
    expect(llamada).not.toHaveBeenCalled();
    avanzar(1);
    await expect(corta.ejecutar(llamada)).resolves.toBe("ok");
  });

  it("una respuesta buena reinicia la cuenta", async () => {
    const { corta } = armar();
    await fallar(corta, 2);
    await corta.ejecutar(() => Promise.resolve("ok"));
    await fallar(corta, 2);
    await expect(corta.ejecutar(() => Promise.resolve("ok"))).resolves.toBe("ok");
  });

  it("pasada la pausa prueba con una sola llamada; si falla, vuelve a esperar", async () => {
    const { corta, avanzar } = armar();
    await fallar(corta, 3);
    avanzar(30_000);
    let soltar = () => {};
    const prueba = corta.ejecutar(
      () => new Promise((_, no) => (soltar = () => no(new ErrorErp("m", null, true)))),
    );
    const otra = vi.fn(() => Promise.resolve("ok"));
    await expect(corta.ejecutar(otra)).rejects.toThrow(ErrorErp);
    soltar();
    await expect(prueba).rejects.toThrow(ErrorErp);
    avanzar(29_999);
    await expect(corta.ejecutar(otra)).rejects.toThrow(ErrorErp);
    expect(otra).not.toHaveBeenCalled();
  });

  it("un 5xx cuenta como falla; un 429, una respuesta fuera de contrato u otro error, no", async () => {
    const { corta } = armar();
    await fallar(corta, 5, conEstado(429));
    await fallar(corta, 5, () => Promise.reject(new ErrorErp("contrato", 200, false)));
    for (let i = 0; i < 5; i++) {
      await expect(corta.ejecutar(() => Promise.reject(new TypeError("x")))).rejects.toThrow();
    }
    await expect(corta.ejecutar(() => Promise.resolve("ok"))).resolves.toBe("ok");
    await fallar(corta, 3, conEstado(503));
    await expect(corta.ejecutar(() => Promise.resolve("ok"))).rejects.toThrow(ErrorErp);
  });

  it("una llamada vieja que falla tarde no alarga la pausa", async () => {
    const { corta, avanzar } = armar();
    let soltar = () => {};
    const vieja = corta.ejecutar(
      () => new Promise((_, no) => (soltar = () => no(new ErrorErp("m", null, true)))),
    );
    await fallar(corta, 3);
    avanzar(20_000);
    soltar();
    await expect(vieja).rejects.toThrow(ErrorErp);
    avanzar(10_000);
    await expect(corta.ejecutar(() => Promise.resolve("ok"))).resolves.toBe("ok");
  });
});
