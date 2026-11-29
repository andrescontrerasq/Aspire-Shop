import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { z } from "zod";

// Regla 3: los esquemas del contrato se copian del ERP y no se editan a mano.

const carpeta = path.join(import.meta.dirname, "esquemas");

const origen = z
  .object({
    origen: z.string(),
    commitErp: z.string().nullable(),
    copiadoEn: z.string().nullable(),
    archivos: z.record(z.string(), z.string().regex(/^[0-9a-f]{64}$/)),
  })
  .parse(JSON.parse(readFileSync(path.join(import.meta.dirname, "origen.json"), "utf8")));

const enDisco = readdirSync(carpeta).filter((nombre) => nombre !== ".gitkeep");

function sha256(nombre: string): string {
  return createHash("sha256")
    .update(readFileSync(path.join(carpeta, nombre)))
    .digest("hex");
}

describe("contratos copiados del ERP", () => {
  it("cada archivo en esquemas/ está registrado en origen.json", () => {
    expect(enDisco.filter((nombre) => !(nombre in origen.archivos))).toEqual([]);
  });

  it("cada archivo registrado existe en esquemas/", () => {
    expect(Object.keys(origen.archivos).filter((nombre) => !enDisco.includes(nombre))).toEqual([]);
  });

  it("ningún archivo fue editado a mano (hash idéntico al registrado)", () => {
    const distintos = enDisco.filter((nombre) => sha256(nombre) !== origen.archivos[nombre]);
    expect(distintos).toEqual([]);
  });

  it("si hay archivos, se sabe de qué commit del ERP vienen", () => {
    if (enDisco.length > 0) {
      expect(origen.commitErp).toMatch(/^[0-9a-f]{7,40}$/);
      expect(origen.copiadoEn).not.toBeNull();
    }
  });
});
