import { describe, expect, it, vi } from "vitest";
import {
  sobre as armarSobre,
  datosClienteAnonimizado,
  datosPedidoAnonimizado,
  datosPrecio,
  UUID_B,
  UUID_C,
} from "../../contratos/esquemas/fixtures";
import { firmar } from "./firma";
import { recibirEventos } from "./recibir";

const secreto = "s".repeat(40);
const ahora = new Date("2026-12-01T15:00:00.000Z");
const t = Math.floor(ahora.getTime() / 1000);

const evento = armarSobre("precio", datosPrecio);
const lote = (...eventos: unknown[]) => JSON.stringify({ eventos });

function armar(estado: "procesado" | "repetido" | "ignorado" = "procesado") {
  const procesar = vi.fn(() => Promise.resolve(estado));
  const registrarRechazo = vi.fn(() => Promise.resolve());
  const dependencias = { secretos: [secreto], ahora: () => ahora, procesar, registrarRechazo };
  const enviar = (cuerpo: string, cabecera: string | null = firmar({ secreto, cuerpo, t })) =>
    recibirEventos({ cuerpo, cabecera }, dependencias);
  return { procesar, registrarRechazo, enviar };
}

describe("recibirEventos", () => {
  it("200 con un resultado por evento, en el mismo orden", async () => {
    const { enviar, procesar } = armar("procesado");
    const otro = { ...evento, id: UUID_B, version: "18343" };
    const r = await enviar(lote(evento, otro));
    expect(r).toEqual({
      status: 200,
      body: {
        resultados: [
          { id: evento.id, resultado: "aplicado" },
          { id: UUID_B, resultado: "aplicado" },
        ],
      },
    });
    expect(procesar).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["cliente_anonimizado", datosClienteAnonimizado],
    ["pedido_anonimizado", datosPedidoAnonimizado],
  ])("acepta %s y lo pasa a procesar", async (tipo, datos) => {
    const { enviar, procesar } = armar("procesado");
    const anonimizado = armarSobre(tipo, datos);
    const r = await enviar(lote(anonimizado));
    expect(r).toEqual({
      status: 200,
      body: { resultados: [{ id: anonimizado.id, resultado: "aplicado" }] },
    });
    expect(procesar).toHaveBeenCalledWith(
      expect.objectContaining({ tipo, entidad_id: anonimizado.entidad_id }),
    );
  });

  it.each([
    ["cliente_anonimizado", datosClienteAnonimizado],
    ["pedido_anonimizado", datosPedidoAnonimizado],
  ])("422 de un %s con datos de más guarda su tipo, nunca los valores", async (tipo, datos) => {
    const { enviar, registrarRechazo } = armar();
    const malo = armarSobre(tipo, { ...datos, correo: "ana@example.com" });
    const r = await enviar(lote(malo));
    expect(r.status).toBe(422);
    expect(registrarRechazo).toHaveBeenCalledWith(
      expect.objectContaining({ eventoId: malo.id, tipo }),
    );
    expect(JSON.stringify(registrarRechazo.mock.calls)).not.toContain("ana@example.com");
    expect(JSON.stringify(r.body)).not.toContain("ana@example.com");
  });

  it("traduce repetido a duplicado e ignorado a ignorado", async () => {
    for (const [estado, resultado] of [
      ["repetido", "duplicado"],
      ["ignorado", "ignorado"],
    ] as const) {
      const { enviar } = armar(estado);
      const r = await enviar(lote(evento));
      expect(r.body).toEqual({ resultados: [{ id: evento.id, resultado }] });
    }
  });

  it("401 uniforme, sin tocar la base, si la firma falta, es mala o está vencida", async () => {
    const cuerpo = lote(evento);
    const casos = [
      null,
      "basura",
      firmar({ secreto: "x".repeat(40), cuerpo, t }),
      firmar({ secreto, cuerpo, t: t - 3600 }),
    ];
    const respuestas = new Set<string>();
    for (const cabecera of casos) {
      const { enviar, procesar, registrarRechazo } = armar();
      const r = await enviar(cuerpo, cabecera);
      expect(r.status).toBe(401);
      respuestas.add(JSON.stringify(r));
      expect(procesar).not.toHaveBeenCalled();
      expect(registrarRechazo).not.toHaveBeenCalled();
    }
    expect(respuestas.size).toBe(1);
  });

  it("400 si el cuerpo firmado no es JSON", async () => {
    const { enviar, procesar } = armar();
    expect((await enviar("{no es json")).status).toBe(400);
    expect(procesar).not.toHaveBeenCalled();
  });

  it("422 y registro del rechazo (solo rutas) si un evento no pasa el esquema", async () => {
    const { enviar, procesar, registrarRechazo } = armar();
    const malo = { ...evento, id: UUID_C, version: "secreto-valor" };
    const r = await enviar(lote(evento, malo));
    expect(r.status).toBe(422);
    expect(r.body).toEqual({ error: "evento_invalido", rutas: ["eventos.1.version"] });
    expect(procesar).not.toHaveBeenCalled();
    expect(registrarRechazo).toHaveBeenCalledWith({
      eventoId: UUID_C,
      tipo: "precio",
      rutas: ["eventos.1.version"],
    });
    expect(JSON.stringify([r, registrarRechazo.mock.calls])).not.toContain("secreto-valor");
  });

  it("422 guarda id y tipo como nulos si ellos mismos son inválidos", async () => {
    const { enviar, registrarRechazo } = armar();
    await enviar(lote({ ...evento, id: "<script>", tipo: "algo-raro" }));
    expect(registrarRechazo).toHaveBeenCalledWith(
      expect.objectContaining({ eventoId: null, tipo: null }),
    );
  });

  it("422 con costos en datos: se rechaza y no se procesa", async () => {
    const { enviar, procesar } = armar();
    const r = await enviar(lote({ ...evento, datos: { ...datosPrecio, costo: "10.00" } }));
    expect(r.status).toBe(422);
    expect(procesar).not.toHaveBeenCalled();
  });

  it("422 si la versión no cabe en un bigint de PostgreSQL", async () => {
    const { enviar, procesar } = armar();
    const r = await enviar(lote({ ...evento, version: "9223372036854775808" }));
    expect(r.status).toBe(422);
    expect(r.body).toEqual({ error: "evento_invalido", rutas: ["eventos.0.version"] });
    expect(procesar).not.toHaveBeenCalled();
  });

  it("422 si el lote está vacío, repite ids o no tiene la forma { eventos }", async () => {
    for (const cuerpo of [lote(), lote(evento, evento), JSON.stringify(evento)]) {
      const { enviar, procesar } = armar();
      expect((await enviar(cuerpo)).status).toBe(422);
      expect(procesar).not.toHaveBeenCalled();
    }
  });

  it("503 sin tocar nada si no hay secretos configurados", async () => {
    const procesar = vi.fn();
    const r = await recibirEventos(
      { cuerpo: lote(evento), cabecera: firmar({ secreto, cuerpo: "x", t }) },
      { secretos: [], ahora: () => ahora, procesar, registrarRechazo: vi.fn() },
    );
    expect(r.status).toBe(503);
    expect(procesar).not.toHaveBeenCalled();
  });

  it("si procesar falla, el error sube (el ERP recibe 5xx y reintenta)", async () => {
    const { enviar, procesar } = armar();
    procesar.mockRejectedValueOnce(new Error("base caída"));
    await expect(enviar(lote(evento))).rejects.toThrow("base caída");
  });
});
