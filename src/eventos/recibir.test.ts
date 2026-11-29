import { describe, expect, it, vi } from "vitest";
import { firmar } from "./firma";
import { recibirEvento } from "./recibir";

const secreto = "s".repeat(40);
const ahora = new Date("2026-12-01T15:00:00.000Z");
const t = Math.floor(ahora.getTime() / 1000);

const sobre = {
  id: "2b1d9a4e-6c52-4f0e-9d5e-0a7f4c1f8a11",
  tipo: "precio",
  entidad_id: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
  version: "18342",
  ocurrido_en: "2026-12-01T15:04:05.123Z",
  esquema: 1,
  datos: { precio: "59.90" },
};

function armar(estado: "procesado" | "repetido" | "ignorado" = "procesado") {
  const procesar = vi.fn(() => Promise.resolve(estado));
  const registrarRechazo = vi.fn(() => Promise.resolve());
  const dependencias = { secretos: [secreto], ahora: () => ahora, procesar, registrarRechazo };
  const enviar = (cuerpo: string, cabecera: string | null = firmar({ secreto, cuerpo, t })) =>
    recibirEvento({ cuerpo, cabecera }, dependencias);
  return { procesar, registrarRechazo, enviar };
}

describe("recibirEvento", () => {
  it("200 con el estado cuando todo es válido", async () => {
    for (const estado of ["procesado", "repetido", "ignorado"] as const) {
      const { enviar, procesar } = armar(estado);
      expect(await enviar(JSON.stringify(sobre))).toEqual({ status: 200, body: { estado } });
      expect(procesar).toHaveBeenCalledTimes(1);
    }
  });

  it("401 uniforme, sin tocar la base, si la firma falta, es mala o está vencida", async () => {
    const cuerpo = JSON.stringify(sobre);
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

  it("422 y registro del rechazo (solo rutas) si no pasa el esquema", async () => {
    const { enviar, procesar, registrarRechazo } = armar();
    const r = await enviar(JSON.stringify({ ...sobre, version: "secreto-valor", tipo: "precio" }));
    expect(r).toEqual({ status: 422, body: { error: "evento_invalido", rutas: ["version"] } });
    expect(procesar).not.toHaveBeenCalled();
    expect(registrarRechazo).toHaveBeenCalledWith({
      eventoId: sobre.id,
      tipo: "precio",
      rutas: ["version"],
    });
    expect(JSON.stringify(registrarRechazo.mock.calls)).not.toContain("secreto-valor");
  });

  it("422 guarda id y tipo como nulos si ellos mismos son inválidos", async () => {
    const { enviar, registrarRechazo } = armar();
    await enviar(JSON.stringify({ ...sobre, id: "<script>", tipo: "algo-raro" }));
    expect(registrarRechazo).toHaveBeenCalledWith(
      expect.objectContaining({ eventoId: null, tipo: null }),
    );
  });

  it("422 con costos en datos: se rechaza y no se procesa", async () => {
    const { enviar, procesar } = armar();
    const r = await enviar(JSON.stringify({ ...sobre, datos: { costo: "10.00" } }));
    expect(r.status).toBe(422);
    expect(procesar).not.toHaveBeenCalled();
  });

  it("503 sin tocar nada si no hay secretos configurados", async () => {
    const procesar = vi.fn();
    const r = await recibirEvento(
      { cuerpo: JSON.stringify(sobre), cabecera: firmar({ secreto, cuerpo: "x", t }) },
      { secretos: [], ahora: () => ahora, procesar, registrarRechazo: vi.fn() },
    );
    expect(r.status).toBe(503);
    expect(procesar).not.toHaveBeenCalled();
  });
});
