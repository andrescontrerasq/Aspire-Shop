import { esClaveValida } from "@/fotos/almacen";
import { almacenDeFotos } from "@/fotos/servidor";

// Sirve las fotos de producto que la tienda descargó del ERP (ADR 0008). El nombre del archivo es
// `<id>-<hash>.jpg` y nunca cambia, así que se puede guardar en caché para siempre (navegador y CDN).
// Solo responde a claves con esa forma exacta: cualquier otra cosa es un 404, sin decir por qué.

export const runtime = "nodejs";

const CABECERAS_404 = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };

export async function GET(
  request: Request,
  { params }: { params: Promise<{ archivo: string }> },
): Promise<Response> {
  const { archivo } = await params;
  if (!esClaveValida(archivo)) {
    return new Response("No encontrado", { status: 404, headers: CABECERAS_404 });
  }
  // El hash va en el nombre y es lo que identifica el contenido: sirve de ETag.
  const etiqueta = `"${archivo.slice(37, 101)}"`;
  const cabeceras = {
    ETag: etiqueta,
    "Cache-Control": "public, max-age=31536000, immutable",
    "X-Content-Type-Options": "nosniff",
  };
  if (request.headers.get("if-none-match") === etiqueta) {
    return new Response(null, { status: 304, headers: cabeceras });
  }

  let bytes: Uint8Array | null;
  try {
    bytes = await almacenDeFotos().leer(archivo);
  } catch {
    // Un fallo del almacén no es «no existe»: no se cachea.
    return new Response("Error", { status: 503, headers: CABECERAS_404 });
  }
  if (!bytes) return new Response("No encontrado", { status: 404, headers: CABECERAS_404 });

  return new Response(new Uint8Array(bytes), {
    status: 200,
    headers: {
      ...cabeceras,
      "Content-Type": "image/jpeg",
      "Content-Length": String(bytes.length),
    },
  });
}
