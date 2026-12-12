import { AwsClient } from "aws4fetch";
import { PATRON_BUCKET_R2, PATRON_CUENTA_R2 } from "./patrones-r2";
import { esClaveValida, type AlmacenDeFotos } from "./almacen";

// Almacén de fotos en un bucket R2 propio de la tienda (ADR 0008), por la API S3 de Cloudflare. Las
// claves se validan siempre (forma exacta). Los errores llevan solo el estado HTTP: nunca la URL,
// las llaves ni la clave.

const CUENTA = PATRON_CUENTA_R2;
const BUCKET = PATRON_BUCKET_R2;

export interface ConfiguracionR2 {
  cuentaId: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  /** Solo para pruebas. */
  fetch?: (peticion: Request) => Promise<Response>;
}

function exigirClave(clave: string): void {
  if (!esClaveValida(clave)) throw new Error("Clave de foto inválida.");
}

export function crearAlmacenDeR2(config: ConfiguracionR2): AlmacenDeFotos {
  if (!CUENTA.test(config.cuentaId)) throw new Error("R2_CUENTA_ID inválido.");
  if (!BUCKET.test(config.bucket)) throw new Error("R2_BUCKET_FOTOS inválido.");
  const cliente = new AwsClient({
    accessKeyId: config.accessKeyId,
    secretAccessKey: config.secretAccessKey,
    service: "s3",
    region: "auto",
    retries: 0,
  });
  const enviar = config.fetch ?? ((peticion: Request) => fetch(peticion));
  const base = `https://${config.cuentaId}.r2.cloudflarestorage.com/${config.bucket}`;

  async function pedir(clave: string, init: RequestInit): Promise<Response> {
    exigirClave(clave);
    try {
      const firmada = await cliente.sign(`${base}/${clave}`, { ...init, redirect: "manual" });
      return await enviar(firmada);
    } catch {
      // El error original puede traer la URL o las llaves.
      throw new Error("No se pudo comunicar con el almacén de fotos.");
    }
  }
  const fallo = (respuesta: Response) =>
    new Error(`El almacén de fotos respondió ${respuesta.status}.`);

  return {
    async existe(clave) {
      const r = await pedir(clave, { method: "HEAD" });
      if (r.status === 200) return true;
      if (r.status === 404) return false;
      throw fallo(r);
    },
    async guardar(clave, bytes) {
      const r = await pedir(clave, {
        method: "PUT",
        body: bytes as BodyInit,
        headers: {
          "content-type": "image/jpeg",
          "cache-control": "public, max-age=31536000, immutable",
        },
      });
      if (r.status !== 200) throw fallo(r);
    },
    async leer(clave) {
      const r = await pedir(clave, { method: "GET" });
      if (r.status === 404) return null;
      if (r.status !== 200) throw fallo(r);
      return new Uint8Array(await r.arrayBuffer());
    },
  };
}
