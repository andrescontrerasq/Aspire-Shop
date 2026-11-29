import { existsSync } from "node:fs";
import path from "node:path";
import { leerDesdeGit, sincronizar, verificar } from "./sincronizar";

// pnpm contrato:sincronizar            copia el contrato del ERP (origin/main) y registra origen.json
// pnpm contrato:verificar              falla si lo copiado difiere del ERP
// Opciones: --erp <carpeta> (por defecto la carpeta hermana Aspire-ERP) y --ref <referencia> (por defecto origin/main).
// El ERP se lee con git (solo lectura); aquí no se hace fetch: si origin/main está viejo, actualízalo en una sesión del ERP.

const raiz = path.resolve(import.meta.dirname, "..");
const args = process.argv.slice(2);
const opcion = (nombre: string, defecto: string) => {
  const i = args.indexOf(nombre);
  return i >= 0 && args[i + 1] ? args[i + 1]! : defecto;
};

// Busca Aspire-ERP como hermana de esta carpeta o de alguna carpeta superior (sirve también desde un worktree).
function buscarErp(): string {
  for (let dir = raiz; path.dirname(dir) !== dir; dir = path.dirname(dir)) {
    const candidata = path.join(path.dirname(dir), "Aspire-ERP");
    if (existsSync(candidata)) return candidata;
  }
  return path.resolve(raiz, "../Aspire-ERP");
}

const erpOpcion = args.indexOf("--erp");
const erp =
  erpOpcion >= 0 && args[erpOpcion + 1] ? path.resolve(args[erpOpcion + 1]!) : buscarErp();
const ref = opcion("--ref", "origin/main");
const destino = path.join(import.meta.dirname, "esquemas");

try {
  const { archivos, commit } = leerDesdeGit(erp, ref);
  if (args.includes("--verificar")) {
    const d = verificar({ fuente: archivos, destino });
    const hayCambios = d.nuevos.length + d.cambiados.length + d.sobran.length > 0;
    if (hayCambios) {
      console.error(`El contrato difiere del ERP (${ref} @ ${commit.slice(0, 7)}):`, d);
      console.error("Corre: pnpm contrato:sincronizar");
      process.exit(1);
    }
    console.log(`Contrato en paridad con el ERP (${ref} @ ${commit.slice(0, 7)}).`);
  } else {
    sincronizar({
      fuente: archivos,
      destino,
      origenJson: path.join(import.meta.dirname, "origen.json"),
      commitErp: commit,
      ahora: new Date(),
    });
    console.log(
      `Copiados ${Object.keys(archivos).length} archivos del ERP @ ${commit.slice(0, 7)}.`,
    );
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
