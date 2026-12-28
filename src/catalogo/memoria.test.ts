import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { crearMemoria } from "./memoria";

function armar() {
  const lecturas: { resolver: (v: string) => void; fallar: () => void }[] = [];
  const leer = vi.fn(
    () =>
      new Promise<string>((resolver, no) =>
        lecturas.push({ resolver, fallar: () => no(new Error("base caída")) }),
      ),
  );
  const alFallar = vi.fn();
  let version = 0;
  const memoria = crearMemoria({
    leer,
    versionActual: () => version,
    vigenciaMs: 60_000,
    esperaMs: 1_000,
    reintentoMs: 5_000,
    alFallar,
  });
  const cargar = async (valor: string) => {
    const pedido = memoria.obtener();
    lecturas.at(-1)!.resolver(valor);
    expect(await pedido).toBe(valor);
  };
  const cambio = () => void version++;
  return { memoria, cambio, leer, lecturas, alFallar, cargar };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("crearMemoria", () => {
  it("varias visitas a la vez comparten una sola lectura, y las siguientes no leen", async () => {
    const { memoria, leer, lecturas } = armar();
    const pedidos = [memoria.obtener(), memoria.obtener(), memoria.obtener()];
    lecturas[0]!.resolver("a");
    expect(await Promise.all(pedidos)).toEqual(["a", "a", "a"]);
    expect(await memoria.obtener()).toBe("a");
    expect(leer).toHaveBeenCalledTimes(1);
  });

  it("se vuelve a leer al vencer y al invalidarse, y la visita recibe lo nuevo", async () => {
    const { memoria, cambio, leer, cargar } = armar();
    await cargar("a");
    vi.advanceTimersByTime(59_999);
    expect(await memoria.obtener()).toBe("a");
    vi.advanceTimersByTime(1);
    await cargar("b");
    cambio();
    await cargar("c");
    expect(leer).toHaveBeenCalledTimes(3);
  });

  it("un cambio que llega durante una lectura obliga a leer otra vez", async () => {
    const { memoria, cambio, lecturas } = armar();
    const antes = memoria.obtener();
    cambio();
    const despues = memoria.obtener();
    expect(lecturas).toHaveLength(2);
    lecturas[1]!.resolver("nueva");
    expect(await despues).toBe("nueva");
    lecturas[0]!.resolver("vieja");
    await antes;
    expect(await memoria.obtener()).toBe("nueva");
  });

  it("si la base falla, muestra la última copia y no reintenta en cada visita", async () => {
    const { memoria, leer, lecturas, alFallar, cargar } = armar();
    await cargar("a");
    vi.advanceTimersByTime(60_000);
    const pedido = memoria.obtener();
    lecturas[1]!.fallar();
    expect(await pedido).toBe("a");
    expect(alFallar).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(4_999);
    expect(await memoria.obtener()).toBe("a");
    expect(leer).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(1);
    await cargar("b");
  });

  it("un cambio que llega durante la pausa se lee enseguida", async () => {
    const { memoria, cambio, lecturas, cargar } = armar();
    await cargar("a");
    vi.advanceTimersByTime(60_000);
    const pedido = memoria.obtener();
    lecturas[1]!.fallar();
    await pedido;
    cambio();
    await cargar("b");
  });

  it("si la base no contesta, espera un segundo y muestra la última copia", async () => {
    const { memoria, leer, lecturas, cargar } = armar();
    await cargar("a");
    vi.advanceTimersByTime(60_000);
    const pedido = memoria.obtener();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(await pedido).toBe("a");
    expect(await memoria.obtener()).toBe("a");
    lecturas[1]!.resolver("b");
    await vi.advanceTimersByTimeAsync(0);
    expect(await memoria.obtener()).toBe("b");
    expect(leer).toHaveBeenCalledTimes(2);
  });

  it("sin ninguna copia, el fallo llega a la página y la siguiente visita vuelve a leer", async () => {
    const { memoria, lecturas, cargar } = armar();
    const pedido = memoria.obtener();
    lecturas[0]!.fallar();
    await expect(pedido).rejects.toThrow("base caída");
    await cargar("a");
  });
});
