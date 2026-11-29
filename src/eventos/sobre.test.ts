import { describe, expect, it } from "vitest";
import { leerSobre } from "./sobre";

const valido = {
  id: "2b1d9a4e-6c52-4f0e-9d5e-0a7f4c1f8a11",
  tipo: "precio",
  entidad_id: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
  version: "18342",
  ocurrido_en: "2026-12-01T15:04:05.123Z",
  esquema: 1,
  datos: { precio: "59.90" },
};

describe("leerSobre (spec 4.2)", () => {
  it("acepta un sobre válido", () => {
    const r = leerSobre(valido);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.sobre.version).toBe("18342");
  });

  it("acepta una versión mayor que un entero de 32 bits", () => {
    expect(leerSobre({ ...valido, version: "9007199254740993" }).ok).toBe(true);
  });

  it.each(["tipo", "id", "entidad_id", "version", "ocurrido_en", "esquema", "datos"])(
    "rechaza si falta %s",
    (campo) => {
      const sobre: Record<string, unknown> = { ...valido };
      delete sobre[campo];
      const r = leerSobre(sobre);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.rutas).toContain(campo);
    },
  );

  it.each([
    ["version", "abc"],
    ["version", "0"],
    ["version", "-3"],
    ["version", "01"],
    ["version", 18342],
    ["version", "9223372036854775808"],
    ["tipo", "cliente"],
    ["id", "no-es-uuid"],
    ["esquema", 2],
    ["ocurrido_en", "ayer"],
    ["datos", "texto"],
  ])("rechaza %s = %j", (campo, valor) => {
    expect(leerSobre({ ...valido, [campo]: valor }).ok).toBe(false);
  });

  it("acepta los seis tipos de la spec", () => {
    for (const tipo of [
      "categoria",
      "marca",
      "producto",
      "precio",
      "disponibilidad",
      "tarifa_envio",
    ]) {
      expect(leerSobre({ ...valido, tipo }).ok).toBe(true);
    }
  });

  it("rechaza datos con costos o márgenes y no devuelve su valor (regla 4)", () => {
    const r = leerSobre({
      ...valido,
      datos: { precio: "59.90", skus: [{ id: "a", costo_unitario: "31.20" }], Margen: "0.4" },
    });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.rutas).toEqual(
        expect.arrayContaining(["datos.skus.0.costo_unitario", "datos.Margen"]),
      );
      expect(JSON.stringify(r)).not.toContain("31.20");
    }
  });

  it("no filtra valores en los motivos de rechazo", () => {
    const r = leerSobre({ ...valido, version: "valor-secreto-123" });
    expect(JSON.stringify(r)).not.toContain("valor-secreto-123");
  });

  it("rechaza algo que no es un objeto", () => {
    for (const x of [null, "x", 3, []]) expect(leerSobre(x).ok).toBe(false);
  });
});
