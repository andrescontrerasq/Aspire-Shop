import { describe, expect, it } from "vitest";
import { firmar, verificarFirma } from "./firma";

const secreto = "s".repeat(40);
const anterior = "a".repeat(40);
const ahora = new Date("2026-12-01T15:00:00.000Z");
const t = Math.floor(ahora.getTime() / 1000);
const cuerpo = '{"id":"x","version":"1"}';

const verificar = (cabecera: string | null, cuerpoRecibido = cuerpo, secretos = [secreto]) =>
  verificarFirma({ cabecera, cuerpo: cuerpoRecibido, secretos, ahora });

describe("verificarFirma (spec 4.3)", () => {
  it("acepta una firma válida", () => {
    expect(verificar(firmar({ secreto, cuerpo, t }))).toEqual({ ok: true });
  });

  it("rechaza si falta la cabecera", () => {
    expect(verificar(null)).toEqual({ ok: false, motivo: "ausente" });
    expect(verificar("")).toEqual({ ok: false, motivo: "ausente" });
  });

  it.each([
    "basura",
    "t=abc,v1=00",
    `t=${t}`,
    `v1=${"0".repeat(64)}`,
    `t=${t},v1=zz`,
    `t=${t},v1=`,
  ])("rechaza una cabecera mal formada (%s)", (cabecera) => {
    expect(verificar(cabecera)).toEqual({ ok: false, motivo: "formato" });
  });

  it("rechaza si el cuerpo fue alterado", () => {
    const cabecera = firmar({ secreto, cuerpo, t });
    expect(verificar(cabecera, `${cuerpo} `)).toEqual({ ok: false, motivo: "no_coincide" });
  });

  it("rechaza si se firmó con otro secreto", () => {
    expect(verificar(firmar({ secreto: "x".repeat(40), cuerpo, t }))).toEqual({
      ok: false,
      motivo: "no_coincide",
    });
  });

  it("rechaza si cambia el t (la firma cubre t + cuerpo)", () => {
    const cabecera = firmar({ secreto, cuerpo, t }).replace(`t=${t}`, `t=${t + 1}`);
    expect(verificar(cabecera)).toEqual({ ok: false, motivo: "no_coincide" });
  });

  it("acepta el secreto anterior durante la rotación", () => {
    const cabecera = firmar({ secreto: anterior, cuerpo, t });
    expect(verificar(cabecera, cuerpo, [secreto, anterior])).toEqual({ ok: true });
    expect(verificar(cabecera, cuerpo, [secreto])).toEqual({ ok: false, motivo: "no_coincide" });
  });

  it("acepta hasta 5 minutos de diferencia y rechaza más (pasado y futuro)", () => {
    const en = (segundos: number) => verificar(firmar({ secreto, cuerpo, t: t + segundos }));
    expect(en(-300)).toEqual({ ok: true });
    expect(en(300)).toEqual({ ok: true });
    expect(en(-301)).toEqual({ ok: false, motivo: "vencida" });
    expect(en(301)).toEqual({ ok: false, motivo: "vencida" });
  });

  it("no lanza si el hex tiene otra longitud", () => {
    expect(verificar(`t=${t},v1=abcd`)).toEqual({ ok: false, motivo: "no_coincide" });
  });

  it("sin secretos configurados nunca acepta", () => {
    expect(verificar(firmar({ secreto, cuerpo, t }), cuerpo, [])).toEqual({
      ok: false,
      motivo: "no_coincide",
    });
  });
});
