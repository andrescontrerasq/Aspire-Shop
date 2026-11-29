import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

// Copia el contrato desde Aspire-ERP (solo lectura) sin editarlo (CLAUDE.md, regla 3).
// La fuente es un commit del ERP, no su carpeta de trabajo: lo que no está confirmado no cuenta.

export const RUTA_CONTRATOS_ERP = "packages/contratos/src";

export type Archivos = Record<string, Buffer>;
export type Diferencias = { nuevos: string[]; cambiados: string[]; sobran: string[] };

const CONSERVAR = new Set([".gitkeep"]);

export function sha256(contenido: Buffer): string {
  return createHash("sha256").update(contenido).digest("hex");
}

export function diferencias(fuente: Archivos, destino: Archivos): Diferencias {
  const nuevos = Object.keys(fuente).filter((n) => !(n in destino));
  const cambiados = Object.keys(fuente).filter(
    (n) => n in destino && !fuente[n]!.equals(destino[n]!),
  );
  const sobran = Object.keys(destino).filter((n) => !(n in fuente));
  return { nuevos: nuevos.sort(), cambiados: cambiados.sort(), sobran: sobran.sort() };
}

function validarNombre(nombre: string): void {
  if (!/^[\w.-]+$/.test(nombre) || nombre === "." || nombre === "..") {
    throw new Error(`Nombre de archivo no permitido en el contrato: ${JSON.stringify(nombre)}`);
  }
}

function leerDestino(destino: string): Archivos {
  const resultado: Archivos = {};
  for (const nombre of readdirSync(destino)) {
    if (CONSERVAR.has(nombre)) continue;
    resultado[nombre] = readFileSync(path.join(destino, nombre));
  }
  return resultado;
}

export function verificar(opciones: { fuente: Archivos; destino: string }): Diferencias {
  return diferencias(opciones.fuente, leerDestino(opciones.destino));
}

export function sincronizar(opciones: {
  fuente: Archivos;
  destino: string;
  origenJson: string;
  commitErp: string;
  ahora: Date;
}): void {
  const { fuente, destino, origenJson, commitErp, ahora } = opciones;
  if (!/^[0-9a-f]{7,40}$/.test(commitErp)) {
    throw new Error(`El commit del ERP no parece un sha: ${JSON.stringify(commitErp)}`);
  }
  Object.keys(fuente).forEach(validarNombre);

  mkdirSync(destino, { recursive: true });
  for (const nombre of readdirSync(destino)) {
    if (!CONSERVAR.has(nombre)) rmSync(path.join(destino, nombre), { recursive: true });
  }
  const archivos: Record<string, string> = {};
  for (const nombre of Object.keys(fuente).sort()) {
    writeFileSync(path.join(destino, nombre), fuente[nombre]!);
    archivos[nombre] = sha256(fuente[nombre]!);
  }
  const registro = {
    origen: `Aspire-ERP/${RUTA_CONTRATOS_ERP}`,
    commitErp,
    copiadoEn: ahora.toISOString(),
    archivos,
  };
  writeFileSync(origenJson, `${JSON.stringify(registro, null, 2)}\n`);
}

function git(erp: string, ...args: string[]): Buffer {
  return execFileSync("git", ["-C", erp, ...args], { maxBuffer: 64 * 1024 * 1024 });
}

export function leerDesdeGit(erp: string, ref: string): { archivos: Archivos; commit: string } {
  const commit = git(erp, "rev-parse", "--verify", `${ref}^{commit}`).toString("utf8").trim();
  let nombres: string[];
  try {
    nombres = git(erp, "ls-tree", "--name-only", commit, `${RUTA_CONTRATOS_ERP}/`)
      .toString("utf8")
      .split("\n")
      .filter(Boolean)
      .map((ruta) => path.posix.basename(ruta));
  } catch {
    nombres = [];
  }
  if (nombres.length === 0) {
    throw new Error(
      `${RUTA_CONTRATOS_ERP} no existe o está vacío en ${ref} (${commit.slice(0, 7)}) del ERP. ` +
        "Llega con la W1a; si ya se fusionó, actualiza la referencia del ERP (git fetch allá).",
    );
  }
  const archivos: Archivos = {};
  for (const nombre of nombres) {
    archivos[nombre] = git(erp, "show", `${commit}:${RUTA_CONTRATOS_ERP}/${nombre}`);
  }
  return { archivos, commit };
}
