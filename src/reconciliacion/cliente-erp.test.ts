import { describe, expect, it } from "vitest";
import { crearClienteErp, ErrorErp } from "./cliente-erp";

const TOKEN = "asp_token-de-prueba-que-no-es-real-0123456789";
const URL_ERP = "http://localhost:3200/";

type Llamada = { url: string; init: RequestInit };

function fetchFalso(respuestas: Array<Response | Error>) {
  const llamadas: Llamada[] = [];
  const fn = ((url: string, init: RequestInit) => {
    llamadas.push({ url, init });
    const siguiente = respuestas.shift();
    if (!siguiente) return Promise.reject(new Error("sin más respuestas"));
    if (siguiente instanceof Error) return Promise.reject(siguiente);
    return Promise.resolve(siguiente);
  }) as unknown as typeof fetch;
  return { fn, llamadas };
}

const json = (cuerpo: unknown, status = 200, cabeceras: Record<string, string> = {}) =>
  new Response(JSON.stringify(cuerpo), {
    status,
    headers: { "content-type": "application/json", ...cabeceras },
  });

function cliente(respuestas: Array<Response | Error>) {
  const falso = fetchFalso(respuestas);
  const esperas: number[] = [];
  const c = crearClienteErp({
    url: URL_ERP,
    token: TOKEN,
    fetch: falso.fn,
    esperar: (ms) => {
      esperas.push(ms);
      return Promise.resolve();
    },
  });
  return { c, llamadas: falso.llamadas, esperas };
}

describe("pagina", () => {
  it("pide la instantánea con el token, el límite y el cursor", async () => {
    const { c, llamadas } = cliente([json({ items: [], siguiente: null })]);
    await expect(c.pagina("120")).resolves.toEqual({ items: [], siguiente: null });
    expect(llamadas[0]?.url).toBe(
      "http://localhost:3200/v1/catalogo/instantanea?limite=500&cursor=120",
    );
    const cabeceras = llamadas[0]?.init.headers as Record<string, string>;
    expect(cabeceras["authorization"]).toBe(`Bearer ${TOKEN}`);
    expect(llamadas[0]?.init.redirect).toBe("error");
  });

  it("sin cursor en la primera página", async () => {
    const { c, llamadas } = cliente([json({ items: [], siguiente: null })]);
    await c.pagina(null);
    expect(llamadas[0]?.url).not.toContain("cursor");
  });

  it("rechaza una página que no cumple el contrato (por ejemplo, con costo)", async () => {
    const { c } = cliente([json({ items: [], siguiente: null, costo: "10.00" })]);
    await expect(c.pagina(null)).rejects.toThrow(ErrorErp);
  });

  it("ante un 429 espera lo que dice retry-after y vuelve a pedir", async () => {
    const { c, esperas, llamadas } = cliente([
      json({ error: "limite_excedido", mensaje: "x" }, 429, { "retry-after": "7" }),
      json({ items: [], siguiente: null }),
    ]);
    await c.pagina(null);
    expect(esperas).toEqual([7_000]);
    expect(llamadas).toHaveLength(2);
  });

  it("reintenta errores de red y 5xx, y se rinde al cuarto intento", async () => {
    const { c, esperas } = cliente([
      new Error("ECONNREFUSED"),
      json({}, 503),
      json({}, 502),
      json({}, 500),
    ]);
    const error = await c.pagina(null).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ErrorErp);
    expect((error as ErrorErp).estado).toBe(500);
    expect(esperas).toHaveLength(3);
  });

  it("un 401 no se reintenta y el error no lleva el token ni la URL", async () => {
    const { c, llamadas } = cliente([json({ error: "no_autorizado", mensaje: "x" }, 401)]);
    const error = (await c.pagina(null).catch((e: unknown) => e)) as ErrorErp;
    expect(error.estado).toBe(401);
    expect(error.reintentable).toBe(false);
    expect(error.message).not.toContain(TOKEN);
    expect(error.message).not.toContain("localhost");
    expect(llamadas).toHaveLength(1);
  });
});

describe("informar", () => {
  const informe = {
    fecha: "2026-12-10",
    corrio_en: "2026-12-10T08:00:00.000Z",
    diferencias: { producto: 1, precio: 2, disponibilidad: 0, tarifa_envio: 0 },
  };

  it("manda el informe y valida la respuesta", async () => {
    const id = "3e1c6f4b-5a7d-4c9e-8f4a-0b8d6e5f4a3b";
    const { c, llamadas } = cliente([json({ id, estado: "registrado" }, 201)]);
    await expect(c.informar(informe)).resolves.toEqual({ id, estado: "registrado" });
    expect(llamadas[0]?.url).toBe("http://localhost:3200/v1/reconciliacion");
    expect(llamadas[0]?.init.method).toBe("POST");
    expect(JSON.parse(llamadas[0]?.init.body as string)).toEqual(informe);
  });

  it("un reintento tras un corte de red es seguro: el ERP responde ya_registrado", async () => {
    const id = "3e1c6f4b-5a7d-4c9e-8f4a-0b8d6e5f4a3b";
    const { c } = cliente([new Error("socket hang up"), json({ id, estado: "ya_registrado" })]);
    await expect(c.informar(informe)).resolves.toMatchObject({ estado: "ya_registrado" });
  });

  it("no manda un informe con datos de más", async () => {
    const { c, llamadas } = cliente([]);
    await expect(c.informar({ ...informe, ids: ["x"] } as typeof informe)).rejects.toThrow();
    expect(llamadas).toHaveLength(0);
  });
});
