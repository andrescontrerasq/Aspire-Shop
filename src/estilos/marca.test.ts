import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// tokens-marca.css es una copia exacta de packages/ui/src/tokens.css del ERP (CLAUDE.md: se
// copia, no se importa). Si cambia, se vuelve a copiar y se actualiza el hash en ORIGEN.md.
// Esta prueba detecta ediciones a mano de la copia.

const carpeta = import.meta.dirname;

describe("tokens de marca", () => {
  it("la copia coincide con el hash registrado en ORIGEN.md", () => {
    const copia = readFileSync(path.join(carpeta, "tokens-marca.css"));
    const origen = readFileSync(path.join(carpeta, "ORIGEN.md"), "utf8");
    const registrado = /sha256: `([0-9a-f]{64})`/.exec(origen)?.[1];
    const hashCopia = createHash("sha256").update(copia).digest("hex");
    expect(registrado).toBeDefined();
    expect(hashCopia).toBe(registrado);
  });

  it("incluye los colores principales del manual", () => {
    const css = readFileSync(path.join(carpeta, "tokens-marca.css"), "utf8").toLowerCase();
    for (const color of ["#000970", "#90efc1", "#3f40d6", "#edeffd", "#14153f"]) {
      expect(css).toContain(color);
    }
  });
});
