import { afterEach, describe, expect, it, vi } from "vitest";
import { crearAvisador } from "./avisador";

const DSN = "https://abc123@o1.ingest.example.com/42";
const enviar = vi.fn<typeof fetch>();
const consola = vi.spyOn(console, "error").mockImplementation(() => {});
afterEach(() => {
  enviar.mockReset();
  consola.mockClear();
});

describe("crearAvisador", () => {
  it("sin DSN no envía nada", async () => {
    await crearAvisador({ dsn: undefined, entorno: "production", enviar })(new Error("x"), "/");
    expect(enviar).not.toHaveBeenCalled();
  });

  it("envía el aviso por POST y con tiempo máximo", async () => {
    enviar.mockResolvedValue(new Response("{}"));
    await crearAvisador({ dsn: DSN, entorno: "production", enviar })(new Error("x"), "/");
    const [url, opciones] = enviar.mock.calls[0]!;
    expect(url).toContain("/api/42/envelope/");
    expect(opciones).toMatchObject({ method: "POST", redirect: "error" });
    expect(opciones!.signal).toBeInstanceOf(AbortSignal);
  });

  it("si Sentry falla o rechaza el aviso, no lanza y lo registra sin la clave", async () => {
    const avisar = crearAvisador({ dsn: DSN, entorno: "production", enviar });
    enviar.mockRejectedValueOnce(new Error(`no llega a ${DSN}`));
    await avisar(new Error("x"), "/");
    enviar.mockResolvedValueOnce(new Response("", { status: 429 }));
    await avisar(new Error("x"), "/");
    expect(consola).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(consola.mock.calls)).not.toContain("abc123");
  });

  it("en una caída envía como mucho 20 avisos por minuto", async () => {
    enviar.mockImplementation(() => Promise.resolve(new Response("{}")));
    const avisar = crearAvisador({ dsn: DSN, entorno: "production", enviar });
    for (let i = 0; i < 50; i++) await avisar(new Error("x"), "/");
    expect(enviar).toHaveBeenCalledTimes(20);
  });
});
