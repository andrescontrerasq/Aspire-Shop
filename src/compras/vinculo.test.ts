import { describe, expect, it, vi } from "vitest";
import { ErrorErp, type ClienteCompras } from "@/reconciliacion/cliente-erp";
import { confirmarCodigo, leerCompras, pedirCodigo, quitarVinculo } from "./vinculo";

const CUENTA = "019b0000-0000-7000-8000-000000000001";
const DNI = { tipoDocumento: "dni", numeroDocumento: "40123456" } as const;
const PAGINA = { compras: [], siguiente: null };
const corte = new ErrorErp("El ERP no respondió.", null, true);
const limite = new ErrorErp("El ERP respondió 429.", 429, true);

function erp(cambios: Partial<ClienteCompras> = {}): ClienteCompras {
  const noEsperada = () => Promise.reject(new Error("llamada no esperada"));
  return {
    pedirCodigoDeCompras: vi.fn(noEsperada),
    confirmarCodigoDeCompras: vi.fn(noEsperada),
    comprasDeCliente: vi.fn(noEsperada),
    desvincularCompras: vi.fn(noEsperada),
    ...cambios,
  };
}
const rechazo = (motivo: "incorrecto" | "agotado" | "vencido" | "usado" | "sin_codigo") => () =>
  Promise.resolve({
    ok: false as const,
    error: { error: "codigo_invalido" as const, mensaje: "m", detalle: { motivo } },
  });

describe("pedirCodigo", () => {
  it("enviado, con el correo enmascarado", async () => {
    const c = erp({
      pedirCodigoDeCompras: vi.fn(() =>
        Promise.resolve({ ok: true as const, datos: { enviado: true as const, correo: "a**@x" } }),
      ),
    });
    await expect(pedirCodigo(c, CUENTA, DNI)).resolves.toEqual({
      tipo: "enviado",
      correo: "a**@x",
    });
    expect(c.pedirCodigoDeCompras).toHaveBeenCalledWith({
      cliente_web_id: CUENTA,
      tipo_documento: "dni",
      numero_documento: "40123456",
    });
  });

  it("no enviado, límite y falla", async () => {
    const con = (r: () => ReturnType<ClienteCompras["pedirCodigoDeCompras"]>) =>
      pedirCodigo(erp({ pedirCodigoDeCompras: r }), CUENTA, DNI);
    await expect(
      con(() => Promise.resolve({ ok: true, datos: { enviado: false } })),
    ).resolves.toEqual({ tipo: "no_enviado" });
    await expect(con(() => Promise.reject(limite))).resolves.toEqual({ tipo: "limite" });
    await expect(con(() => Promise.reject(corte))).resolves.toEqual({ tipo: "falla" });
  });
});

describe("confirmarCodigo", () => {
  it("vinculado sin consultar de más", async () => {
    const c = erp({
      confirmarCodigoDeCompras: () => Promise.resolve({ ok: true, datos: { vinculado: true } }),
    });
    await expect(confirmarCodigo(c, CUENTA, "012345")).resolves.toBe("vinculado");
    expect(c.comprasDeCliente).not.toHaveBeenCalled();
  });

  it.each(["incorrecto", "agotado", "vencido", "sin_codigo"] as const)(
    "%s se devuelve tal cual",
    async (motivo) => {
      const c = erp({ confirmarCodigoDeCompras: rechazo(motivo) });
      await expect(confirmarCodigo(c, CUENTA, "012345")).resolves.toBe(motivo);
    },
  );

  it("si se corta la respuesta pero el vínculo quedó hecho, es vinculado", async () => {
    const c = erp({
      confirmarCodigoDeCompras: () => Promise.reject(corte),
      comprasDeCliente: () => Promise.resolve(PAGINA),
    });
    await expect(confirmarCodigo(c, CUENTA, "012345")).resolves.toBe("vinculado");
  });

  it("un doble envío (código usado) con el vínculo hecho es vinculado", async () => {
    const hecho = erp({
      confirmarCodigoDeCompras: rechazo("usado"),
      comprasDeCliente: () => Promise.resolve(PAGINA),
    });
    await expect(confirmarCodigo(hecho, CUENTA, "012345")).resolves.toBe("vinculado");
    const sinVinculo = erp({
      confirmarCodigoDeCompras: rechazo("usado"),
      comprasDeCliente: () => Promise.resolve(null),
    });
    await expect(confirmarCodigo(sinVinculo, CUENTA, "012345")).resolves.toBe("usado");
  });

  it("si no se puede saber, es una falla; un 429 es el límite", async () => {
    const caido = erp({
      confirmarCodigoDeCompras: () => Promise.reject(corte),
      comprasDeCliente: () => Promise.reject(corte),
    });
    await expect(confirmarCodigo(caido, CUENTA, "012345")).resolves.toBe("falla");
    const lleno = erp({ confirmarCodigoDeCompras: () => Promise.reject(limite) });
    await expect(confirmarCodigo(lleno, CUENTA, "012345")).resolves.toBe("limite");
  });
});

describe("leerCompras", () => {
  it("página, sin vínculo y falla", async () => {
    const con = (r: () => ReturnType<ClienteCompras["comprasDeCliente"]>) =>
      leerCompras(erp({ comprasDeCliente: r }), CUENTA, null);
    await expect(con(() => Promise.resolve(PAGINA))).resolves.toEqual({
      tipo: "compras",
      pagina: PAGINA,
    });
    await expect(con(() => Promise.resolve(null))).resolves.toEqual({ tipo: "sin_vinculo" });
    await expect(con(() => Promise.reject(corte))).resolves.toEqual({ tipo: "falla" });
  });

  it("un cursor que el ERP rechaza vuelve a la primera página", async () => {
    const comprasDeCliente = vi.fn((_id: string, cursor: string | null) =>
      cursor === null
        ? Promise.resolve(PAGINA)
        : Promise.reject(new ErrorErp("El ERP respondió 422.", 422, false)),
    );
    await expect(leerCompras(erp({ comprasDeCliente }), CUENTA, "inventado")).resolves.toEqual({
      tipo: "compras",
      pagina: PAGINA,
    });
    expect(comprasDeCliente).toHaveBeenCalledTimes(2);
  });
});

describe("quitarVinculo", () => {
  it("dice si se pudo, sin lanzar", async () => {
    await expect(
      quitarVinculo(erp({ desvincularCompras: () => Promise.resolve() }), CUENTA),
    ).resolves.toBe(true);
    await expect(
      quitarVinculo(erp({ desvincularCompras: () => Promise.reject(corte) }), CUENTA),
    ).resolves.toBe(false);
  });
});

it("un error que no es del ERP no se esconde", async () => {
  const c = erp();
  await expect(pedirCodigo(c, CUENTA, DNI)).rejects.toThrow("llamada no esperada");
});
