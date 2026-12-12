import { mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";

// Almacenamiento de las fotos descargadas del ERP, detrás de una interfaz (ADR 0008): carpeta local
// en desarrollo y pruebas; en producción irá un bucket (R2). Las claves tienen una sola forma
// (`<id>-<hash>.jpg`) y se validan siempre, así que una clave nunca puede salir de la carpeta.

export interface AlmacenDeFotos {
  existe(clave: string): Promise<boolean>;
  guardar(clave: string, bytes: Uint8Array): Promise<void>;
  /** Los bytes, o `null` si no existe. */
  leer(clave: string): Promise<Uint8Array | null>;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const SHA256 = /^[0-9a-f]{64}$/;
const CLAVE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-[0-9a-f]{64}\.jpg$/;

/** Una foto nueva es un archivo nuevo: el hash va en el nombre y el archivo nunca cambia. */
export function claveDeFoto(fotoId: string, hash: string): string {
  const id = fotoId.toLowerCase();
  const huella = hash.toLowerCase();
  if (!UUID.test(id)) throw new Error("El id de la foto no es un uuid.");
  if (!SHA256.test(huella)) throw new Error("El hash de la foto no es un SHA-256.");
  return `${id}-${huella}.jpg`;
}

export function esClaveValida(clave: string): boolean {
  return CLAVE.test(clave);
}

function exigirClave(clave: string): void {
  if (!esClaveValida(clave)) throw new Error("Clave de foto inválida.");
}

export function crearAlmacenDeCarpeta(carpeta: string): AlmacenDeFotos {
  const raiz = path.resolve(carpeta);
  const rutaDe = (clave: string) => path.join(raiz, clave);

  return {
    async existe(clave) {
      exigirClave(clave);
      try {
        return (await stat(rutaDe(clave))).isFile();
      } catch {
        return false;
      }
    },
    async guardar(clave, bytes) {
      exigirClave(clave);
      await mkdir(raiz, { recursive: true });
      // Se escribe a un temporal y se renombra: nadie lee nunca un archivo a medias.
      const temporal = path.join(raiz, `.${randomUUID()}.tmp`);
      try {
        await writeFile(temporal, bytes);
        await rename(temporal, rutaDe(clave));
      } finally {
        await rm(temporal, { force: true });
      }
    },
    async leer(clave) {
      exigirClave(clave);
      try {
        return new Uint8Array(await readFile(rutaDe(clave)));
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
        throw error;
      }
    },
  };
}
