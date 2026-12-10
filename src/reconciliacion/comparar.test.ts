import { describe, expect, it } from "vitest";
import type { Evento } from "../../contratos/esquemas";
import {
  clave,
  debeAplicarse,
  diferenciasInformadas,
  fechaEnLima,
  porAplicar,
  sinDiferencias,
  total,
} from "./comparar";

const SKU = "0b8f3c1e-2d4a-4f6b-9c1d-7e5a3b2c1d0e";
const OTRO = "1c9a4d2f-3e5b-4a7c-8d2e-8f6b4c3d2e1f";

function precio(entidad: string, version: string): Evento {
  return {
    id: "2d0b5e3a-4f6c-4b8d-9e3f-9a7c5d4e3f2a",
    tipo: "precio",
    entidad_id: entidad,
    version,
    ocurrido_en: "2026-12-09T08:00:00.000Z",
    esquema: 1,
    datos: { precio: "59.90", precio_anterior: null },
  };
}

describe("debeAplicarse", () => {
  it("aplica si la tienda no tiene la entidad", () => {
    expect(debeAplicarse("5", undefined)).toBe(true);
  });

  it("aplica si la versión del ERP es mayor", () => {
    expect(debeAplicarse("18342", 18341n)).toBe(true);
  });

  it("no aplica con la misma versión ni con una menor (la tienda ya la tiene)", () => {
    expect(debeAplicarse("18342", 18342n)).toBe(false);
    expect(debeAplicarse("18341", 18342n)).toBe(false);
  });

  it("compara versiones grandes sin perder precisión", () => {
    expect(debeAplicarse("9007199254740993", 9007199254740992n)).toBe(true);
  });
});

describe("porAplicar", () => {
  it("deja solo lo que falta o está atrasado, en el orden recibido", () => {
    const versiones = new Map([[clave("precio", SKU), 10n]]);
    const items = [precio(SKU, "10"), precio(OTRO, "11"), precio(SKU, "12")];
    expect(porAplicar(items, versiones).map((i) => i.version)).toEqual(["11", "12"]);
  });

  it("la clave no distingue mayúsculas en el uuid", () => {
    const versiones = new Map([[clave("precio", SKU.toUpperCase()), 10n]]);
    expect(porAplicar([precio(SKU, "10")], versiones)).toEqual([]);
  });
});

describe("conteos", () => {
  it("al ERP viajan solo producto, precio, disponibilidad y tarifa de envío", () => {
    const d = { ...sinDiferencias(), categoria: 4, marca: 1, producto: 1, precio: 2 };
    expect(diferenciasInformadas(d)).toEqual({
      producto: 1,
      precio: 2,
      disponibilidad: 0,
      tarifa_envio: 0,
    });
    expect(total(d)).toBe(8);
  });
});

describe("fechaEnLima", () => {
  it("las 03:00 de Lima son las 08:00 UTC del mismo día", () => {
    expect(fechaEnLima(new Date("2026-12-10T08:00:00Z"))).toBe("2026-12-10");
  });

  it("antes de las 05:00 UTC todavía es el día anterior en Lima", () => {
    expect(fechaEnLima(new Date("2026-12-10T04:59:59Z"))).toBe("2026-12-09");
    expect(fechaEnLima(new Date("2026-12-10T05:00:00Z"))).toBe("2026-12-10");
  });
});
