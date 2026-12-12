import { describe, expect, it } from "vitest";
import { crearSincronizador } from "./sincronizador";

function pausa() {
  let liberar!: () => void;
  const promesa = new Promise<void>((resolver) => {
    liberar = resolver;
  });
  return { promesa, liberar };
}

describe("crearSincronizador", () => {
  it("ejecuta una vez por cada solicitud aislada", async () => {
    let corridas = 0;
    const s = crearSincronizador(() => {
      corridas++;
      return Promise.resolve();
    });
    await s.solicitar();
    await s.solicitar();
    expect(corridas).toBe(2);
  });

  it("mientras corre una, las solicitudes se juntan en una sola repetición", async () => {
    let corridas = 0;
    const espera = pausa();
    const s = crearSincronizador(async () => {
      corridas++;
      if (corridas === 1) await espera.promesa;
    });
    const primera = s.solicitar();
    void s.solicitar();
    void s.solicitar();
    void s.solicitar();
    espera.liberar();
    await primera;
    await s.inactivo();
    expect(corridas).toBe(2);
  });

  it("nunca corren dos a la vez", async () => {
    let simultaneas = 0;
    let maximo = 0;
    const s = crearSincronizador(async () => {
      simultaneas++;
      maximo = Math.max(maximo, simultaneas);
      await new Promise((r) => setTimeout(r, 5));
      simultaneas--;
    });
    void s.solicitar();
    void s.solicitar();
    void s.solicitar();
    await s.inactivo();
    expect(maximo).toBe(1);
  });

  it("un fallo se registra sin romper al que llamó y la siguiente solicitud corre", async () => {
    const fallos: unknown[] = [];
    let corridas = 0;
    const s = crearSincronizador(
      () => {
        corridas++;
        return corridas === 1 ? Promise.reject(new Error("boom")) : Promise.resolve();
      },
      { alFallar: (e) => fallos.push(e) },
    );
    await expect(s.solicitar()).resolves.toBeUndefined();
    await s.solicitar();
    expect(fallos).toHaveLength(1);
    expect(corridas).toBe(2);
  });
});
