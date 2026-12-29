import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ErrorErp, type LocalDeRecojo } from "@/reconciliacion/cliente-erp";
import { crearCortacircuito } from "@/reconciliacion/cortacircuito";
import { crearTiendas, direccionDeTienda, opcionesDeRecojo } from "./tiendas";

const tienda = (n: number, horario: string | null = null): LocalDeRecojo => ({
  id: `0197a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6${n}`,
  nombre: `Tienda ${n}`,
  direccion: `Av. de Prueba ${n}`,
  ubigeo: "150122",
  horario,
});

function armar() {
  const localesDeRecojo = vi.fn(() => Promise.resolve([tienda(1)]));
  const alFallar = vi.fn();
  const corta = crearCortacircuito({ fallosSeguidos: 3, pausaMs: 30_000 });
  const tiendas = crearTiendas({ erp: { localesDeRecojo }, corta, alFallar });
  return { tiendas, localesDeRecojo, alFallar };
}
const caido = () => Promise.reject(new ErrorErp("El ERP no respondió.", null, true));

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("crearTiendas", () => {
  it("pregunta al ERP una vez cada 10 minutos", async () => {
    const { tiendas, localesDeRecojo } = armar();
    await tiendas.obtener();
    vi.advanceTimersByTime(10 * 60_000 - 1);
    await tiendas.obtener();
    expect(localesDeRecojo).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    await tiendas.obtener();
    expect(localesDeRecojo).toHaveBeenCalledTimes(2);
  });

  it("con el ERP caído sirve la última copia", async () => {
    const { tiendas, localesDeRecojo, alFallar } = armar();
    await tiendas.obtener();
    vi.advanceTimersByTime(10 * 60_000);
    localesDeRecojo.mockImplementation(caido);
    await expect(tiendas.obtener()).resolves.toEqual([tienda(1)]);
    expect(alFallar).toHaveBeenCalledTimes(1);
  });

  it("RT-10: caído y sin copia, falla y deja de llamarlo un rato", async () => {
    const { tiendas, localesDeRecojo } = armar();
    localesDeRecojo.mockImplementation(caido);
    for (let i = 0; i < 5; i++) {
      await expect(tiendas.obtener()).rejects.toBeInstanceOf(ErrorErp);
    }
    expect(localesDeRecojo).toHaveBeenCalledTimes(3);
    localesDeRecojo.mockImplementation(() => Promise.resolve([tienda(1)]));
    vi.advanceTimersByTime(30_000);
    await expect(tiendas.obtener()).resolves.toEqual([tienda(1)]);
  });
});

describe("opcionesDeRecojo", () => {
  it("une cada tienda con su disponibilidad, en el orden del ERP", () => {
    const [a, b] = [tienda(1, "Lun a sáb de 10:00 a 20:00"), tienda(2)];
    const recojo = [
      { local_id: b.id, disponible: false },
      { local_id: a.id, disponible: true },
    ];
    expect(opcionesDeRecojo([a, b], recojo)).toEqual([
      { ...a, disponible: true },
      { ...b, disponible: false },
    ]);
  });

  it("RT-08: no muestra una tienda que el ERP ya desactivó", () => {
    const recojo = [{ local_id: tienda(1).id, disponible: true }];
    expect(opcionesDeRecojo([tienda(1), tienda(2)], recojo).map((t) => t.nombre)).toEqual([
      "Tienda 1",
    ]);
  });
});

describe("direccionDeTienda", () => {
  it.each([
    ["Av. Larco 345", "150122", "Av. Larco 345, Miraflores"],
    ["Av. Larco 345, MIRAFLORES", "150122", "Av. Larco 345, MIRAFLORES"],
    ["Av. Larco 345", "999999", "Av. Larco 345"],
  ])("%s (%s)", (direccion, ubigeo, esperado) => {
    expect(direccionDeTienda({ ...tienda(1), direccion, ubigeo })).toBe(esperado);
  });
});
