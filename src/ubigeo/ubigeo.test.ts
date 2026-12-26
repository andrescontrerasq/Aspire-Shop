import { describe, expect, it } from "vitest";
import { DEPARTAMENTOS, DISTRITOS_LIMA_CALLAO } from "../../contratos/esquemas/ubigeos";
import datos from "./datos.json";
import { departamentos, distritosDe, lugarDeUbigeo, provinciasDe } from "./ubigeo";

describe("lista de ubigeos", () => {
  it("tiene los 25 departamentos, 196 provincias y 1891 distritos", () => {
    expect(departamentos()).toHaveLength(25);
    expect(Object.keys(datos.provincias)).toHaveLength(196);
    expect(Object.keys(datos.distritos)).toHaveLength(1891);
  });

  it("cada distrito cuelga de una provincia y un departamento que existen", () => {
    for (const ubigeo of Object.keys(datos.distritos)) {
      expect(ubigeo).toMatch(/^\d{6}$/);
      expect(Object.hasOwn(datos.provincias, ubigeo.slice(0, 4))).toBe(true);
      expect(Object.hasOwn(DEPARTAMENTOS, ubigeo.slice(0, 2))).toBe(true);
    }
  });

  it("Lima y Callao son exactamente los del contrato con el ERP", () => {
    const propios = Object.entries(datos.distritos).filter(([u]) => /^(1501|0701)/.test(u));
    expect(Object.fromEntries(propios)).toEqual(DISTRITOS_LIMA_CALLAO);
  });

  it("no deja nombres en mayúsculas ni con guion bajo", () => {
    for (const nombre of Object.values(datos.distritos)) {
      expect(nombre).not.toContain("_");
      expect(nombre).not.toMatch(/^\p{Lu}{4}/u);
    }
  });
});

describe("consultas", () => {
  it("dice el distrito, la provincia y el departamento de un ubigeo", () => {
    expect(lugarDeUbigeo("150122")).toEqual({
      distrito: "Miraflores",
      provincia: "Lima",
      departamento: "Lima",
    });
    expect(lugarDeUbigeo("080108")).toMatchObject({ provincia: "Cusco", departamento: "Cusco" });
  });

  it.each(["", "15", "159999", "150199", "__proto__", "toString"])("rechaza %j", (valor) => {
    expect(lugarDeUbigeo(valor)).toBeNull();
  });

  it("lista las provincias y los distritos por nombre", () => {
    expect(provinciasDe("07")).toEqual([{ codigo: "0701", nombre: "Callao" }]);
    expect(distritosDe("0701")).toHaveLength(7);
    const lima = distritosDe("1501").map((d) => d.nombre);
    expect(lima).toEqual([...lima].sort((a, b) => a.localeCompare(b, "es")));
    expect(distritosDe("")).toEqual([]);
  });
});
