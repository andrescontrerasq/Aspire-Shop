import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { diferencias, leerDesdeGit, sha256, sincronizar, verificar } from "./sincronizar";

let temporal: string;

beforeEach(() => {
  temporal = mkdtempSync(path.join(tmpdir(), "contrato-"));
});

afterEach(() => {
  rmSync(temporal, { recursive: true, force: true });
});

function carpeta(nombre: string, archivos: Record<string, string>): string {
  const dir = path.join(temporal, nombre);
  mkdirSync(dir, { recursive: true });
  for (const [archivo, contenido] of Object.entries(archivos)) {
    writeFileSync(path.join(dir, archivo), contenido);
  }
  return dir;
}

const buf = (texto: string) => Buffer.from(texto);

describe("diferencias", () => {
  it("sin cambios cuando fuente y destino son iguales", () => {
    const f = { "a.ts": buf("1"), "b.ts": buf("2") };
    expect(diferencias(f, { ...f })).toEqual({ nuevos: [], cambiados: [], sobran: [] });
  });

  it("detecta nuevos, cambiados y sobrantes", () => {
    const fuente = { "a.ts": buf("1"), "b.ts": buf("nuevo"), "c.ts": buf("3") };
    const destino = { "a.ts": buf("1"), "b.ts": buf("viejo"), "z.ts": buf("9") };
    expect(diferencias(fuente, destino)).toEqual({
      nuevos: ["c.ts"],
      cambiados: ["b.ts"],
      sobran: ["z.ts"],
    });
  });
});

describe("sincronizar", () => {
  it("copia tal cual, quita lo que ya no existe y registra commit, fecha y sha256", () => {
    const destino = carpeta("esquemas", { "viejo.ts": "borrar" });
    const origenJson = path.join(temporal, "origen.json");
    const fuente = { "a.ts": buf("export const a = 1;\n"), "b.ts": buf("export const b = 2;\n") };

    sincronizar({
      fuente,
      destino,
      origenJson,
      commitErp: "abc1234",
      ahora: new Date("2026-12-01T10:00:00.000Z"),
    });

    expect(readdirSync(destino).sort()).toEqual(["a.ts", "b.ts"]);
    expect(readFileSync(path.join(destino, "a.ts"), "utf8")).toBe("export const a = 1;\n");
    expect(JSON.parse(readFileSync(origenJson, "utf8"))).toEqual({
      origen: "Aspire-ERP/packages/contratos/src",
      commitErp: "abc1234",
      copiadoEn: "2026-12-01T10:00:00.000Z",
      archivos: { "a.ts": sha256(fuente["a.ts"]), "b.ts": sha256(fuente["b.ts"]) },
    });
  });

  it("conserva el .gitkeep de la carpeta destino", () => {
    const destino = carpeta("esquemas", { ".gitkeep": "" });
    sincronizar({
      fuente: { "a.ts": buf("1") },
      destino,
      origenJson: path.join(temporal, "origen.json"),
      commitErp: "abc1234",
      ahora: new Date(),
    });
    expect(readdirSync(destino).sort()).toEqual([".gitkeep", "a.ts"]);
  });

  it("rechaza nombres que salen de la carpeta (../ o rutas)", () => {
    const destino = carpeta("esquemas", {});
    for (const nombre of ["../fuera.ts", "sub/a.ts", "..\\fuera.ts"]) {
      expect(() =>
        sincronizar({
          fuente: { [nombre]: buf("x") },
          destino,
          origenJson: path.join(temporal, "origen.json"),
          commitErp: "abc1234",
          ahora: new Date(),
        }),
      ).toThrow(/nombre de archivo/i);
    }
  });

  it("rechaza un commit que no parece un sha", () => {
    expect(() =>
      sincronizar({
        fuente: {},
        destino: carpeta("esquemas", {}),
        origenJson: path.join(temporal, "origen.json"),
        commitErp: "main",
        ahora: new Date(),
      }),
    ).toThrow(/commit/i);
  });
});

describe("verificar", () => {
  it("devuelve diferencias vacías cuando la copia coincide con el ERP", () => {
    const destino = carpeta("esquemas", { "a.ts": "1", ".gitkeep": "" });
    expect(verificar({ fuente: { "a.ts": buf("1") }, destino })).toEqual({
      nuevos: [],
      cambiados: [],
      sobran: [],
    });
  });

  it("avisa cuando el ERP cambió el contrato y aquí falta actualizar", () => {
    const destino = carpeta("esquemas", { "a.ts": "viejo" });
    expect(verificar({ fuente: { "a.ts": buf("nuevo"), "b.ts": buf("2") }, destino })).toEqual({
      nuevos: ["b.ts"],
      cambiados: ["a.ts"],
      sobran: [],
    });
  });
});

describe("leerDesdeGit", () => {
  function repoErp(): string {
    const dir = path.join(temporal, "erp");
    mkdirSync(path.join(dir, "packages/contratos/src"), { recursive: true });
    const git = (...args: string[]) =>
      execFileSync("git", ["-C", dir, "-c", "user.name=t", "-c", "user.email=t@t", ...args], {
        encoding: "utf8",
      });
    git("init", "-q", "-b", "main");
    writeFileSync(path.join(dir, "packages/contratos/src/evento.ts"), "export const e = 1;\n");
    writeFileSync(path.join(dir, "packages/contratos/src/pedido.ts"), "export const p = 1;\n");
    git("add", ".");
    git("commit", "-q", "-m", "contratos");
    // Un cambio sin confirmar no debe colarse: se lee el commit, no la carpeta de trabajo.
    writeFileSync(path.join(dir, "packages/contratos/src/evento.ts"), "export const e = 999;\n");
    return dir;
  }

  it("lee los archivos y el sha del commit indicado, no la carpeta de trabajo", () => {
    const { archivos, commit } = leerDesdeGit(repoErp(), "main");
    expect(Object.keys(archivos).sort()).toEqual(["evento.ts", "pedido.ts"]);
    expect(archivos["evento.ts"]!.toString()).toBe("export const e = 1;\n");
    expect(commit).toMatch(/^[0-9a-f]{40}$/);
  });

  it("falla con un mensaje claro si el ERP aún no tiene packages/contratos", () => {
    const dir = path.join(temporal, "erp-vacio");
    mkdirSync(dir, { recursive: true });
    const git = (...args: string[]) =>
      execFileSync("git", ["-C", dir, "-c", "user.name=t", "-c", "user.email=t@t", ...args]);
    git("init", "-q", "-b", "main");
    writeFileSync(path.join(dir, "x.txt"), "x");
    git("add", ".");
    git("commit", "-q", "-m", "vacío");
    expect(() => leerDesdeGit(dir, "main")).toThrow(/packages\/contratos\/src/);
  });
});
