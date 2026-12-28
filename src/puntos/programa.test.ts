import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ErrorErp, type ClientePuntos, type PuntosCliente } from "@/reconciliacion/cliente-erp";
import { inscribir, leerPuntos } from "./programa";

const CUENTA = "019b0000-0000-7000-8000-000000000001";
const PUNTOS: PuntosCliente = {
  inscrito: "si",
  disponible: 300,
  por_liberar: 95,
  valor_disponible: "6.00",
  minimo: 100,
  multiplo: 5,
  valor_punto: "0.02",
  tope_porcentaje: 30,
  terminos: { version: "v1", parrafos: ["Ganas 1 punto por cada sol."] },
};
const corte = new ErrorErp("El ERP no respondió.", null, true);
const limite = new ErrorErp("El ERP respondió 429.", 429, true);
const noExiste = new ErrorErp("El ERP respondió 404.", 404, false);

const registro = vi.spyOn(console, "error");
beforeEach(() => registro.mockImplementation(() => undefined));
afterEach(() => registro.mockReset());

describe("leerPuntos", () => {
  const con = (puntosDeCliente: ClientePuntos["puntosDeCliente"]) =>
    leerPuntos({ puntosDeCliente }, CUENTA);

  it("saldo, sin vínculo y falla", async () => {
    await expect(con(() => Promise.resolve(PUNTOS))).resolves.toEqual({
      tipo: "puntos",
      puntos: PUNTOS,
    });
    await expect(con(() => Promise.resolve(null))).resolves.toEqual({ tipo: "sin_vinculo" });
    await expect(con(() => Promise.reject(corte))).resolves.toEqual({ tipo: "falla" });
  });

  it("el registro no lleva la cuenta ni los puntos", async () => {
    await con(() => Promise.reject(corte));
    expect(registro.mock.calls).toEqual([["[puntos] leer puntos: estado sin respuesta"]]);
  });

  it("un error que no es del ERP no se esconde", async () => {
    await expect(con(() => Promise.reject(new Error("defecto")))).rejects.toThrow("defecto");
  });
});

describe("inscribir", () => {
  const con = (inscribirEnPuntos: ClientePuntos["inscribirEnPuntos"]) =>
    inscribir({ inscribirEnPuntos }, CUENTA, "v1");

  it("inscrita, con la versión mostrada", async () => {
    const llamada = vi.fn<ClientePuntos["inscribirEnPuntos"]>(() =>
      Promise.resolve({ ok: true, datos: { inscrito: true } }),
    );
    await expect(con(llamada)).resolves.toBe("inscrito");
    expect(llamada).toHaveBeenCalledWith(CUENTA, "v1");
  });

  it.each([
    ["puntos_ya_inscrito", "inscrito"],
    ["puntos_terminos", "terminos"],
    ["puntos_documento", "documento"],
    ["puntos_tope", "falla"],
  ] as const)("%s → %s", async (error, resultado) => {
    await expect(
      con(() => Promise.resolve({ ok: false, error: { error, mensaje: "m" } })),
    ).resolves.toBe(resultado);
  });

  it("sin vínculo, límite y falla", async () => {
    await expect(con(() => Promise.reject(noExiste))).resolves.toBe("sin_vinculo");
    await expect(con(() => Promise.reject(limite))).resolves.toBe("limite");
    await expect(con(() => Promise.reject(corte))).resolves.toBe("falla");
  });
});
