import { describe, expect, it } from "vitest";
import { crearLimitador } from "./limitador";

function armar(opciones: { porClave?: number; global?: number; maxClaves?: number } = {}) {
  let ahora = 1_000_000;
  const limitador = crearLimitador({
    ventanaMs: 60_000,
    maxPorClave: opciones.porClave ?? 3,
    maxGlobal: opciones.global ?? 100,
    maxClaves: opciones.maxClaves ?? 1000,
    ahora: () => ahora,
  });
  return {
    limitador,
    avanzar: (ms: number) => {
      ahora += ms;
    },
  };
}

describe("crearLimitador", () => {
  it("permite hasta el máximo y bloquea la siguiente", () => {
    const { limitador } = armar({ porClave: 3 });
    for (let i = 0; i < 3; i++) expect(limitador.comprobar("a").permitido).toBe(true);
    const bloqueado = limitador.comprobar("a");
    expect(bloqueado.permitido).toBe(false);
  });

  it("dice en cuántos segundos reintentar (nunca menos de 1)", () => {
    const { limitador, avanzar } = armar({ porClave: 1 });
    limitador.comprobar("a");
    expect(limitador.comprobar("a")).toEqual({ permitido: false, reintentarEnSegundos: 60 });
    avanzar(59_500);
    expect(limitador.comprobar("a")).toEqual({ permitido: false, reintentarEnSegundos: 1 });
  });

  it("se reinicia al terminar la ventana", () => {
    const { limitador, avanzar } = armar({ porClave: 1 });
    limitador.comprobar("a");
    expect(limitador.comprobar("a").permitido).toBe(false);
    avanzar(60_000);
    expect(limitador.comprobar("a").permitido).toBe(true);
  });

  it("cada clave tiene su propio cupo", () => {
    const { limitador } = armar({ porClave: 1 });
    expect(limitador.comprobar("a").permitido).toBe(true);
    expect(limitador.comprobar("a").permitido).toBe(false);
    expect(limitador.comprobar("b").permitido).toBe(true);
  });

  it("el tope global corta aunque cada clave esté por debajo (IP falsificadas)", () => {
    const { limitador } = armar({ porClave: 5, global: 4 });
    const resultados = ["a", "b", "c", "d", "e", "f"].map((k) => limitador.comprobar(k).permitido);
    expect(resultados).toEqual([true, true, true, true, false, false]);
  });

  it("las solicitudes bloqueadas por clave no gastan el cupo global", () => {
    const { limitador } = armar({ porClave: 1, global: 2 });
    limitador.comprobar("a");
    for (let i = 0; i < 10; i++) limitador.comprobar("a");
    expect(limitador.comprobar("b").permitido).toBe(true);
    expect(limitador.comprobar("c").permitido).toBe(false);
  });

  it("no guarda más claves que el máximo: las que sobran comparten un cupo", () => {
    const { limitador } = armar({ porClave: 1, maxClaves: 2 });
    expect(limitador.comprobar("a").permitido).toBe(true);
    expect(limitador.comprobar("b").permitido).toBe(true);
    // Con la tabla llena, las claves nuevas caen en un cupo compartido.
    expect(limitador.comprobar("c").permitido).toBe(true);
    expect(limitador.comprobar("d").permitido).toBe(false);
    expect(limitador.tamano()).toBeLessThanOrEqual(3);
  });

  it("limpia las claves vencidas al llenarse en vez de rechazar gente nueva", () => {
    const { limitador, avanzar } = armar({ porClave: 1, maxClaves: 2 });
    limitador.comprobar("a");
    limitador.comprobar("b");
    avanzar(60_000);
    expect(limitador.comprobar("c").permitido).toBe(true);
    expect(limitador.comprobar("d").permitido).toBe(true);
  });
});
