// Solo para infra/probar-despliegue.sh: la parte del ERP que usa la reconciliación. Su catálogo trae
// una foto que la tienda no tiene y un producto menos: la tarea debe bajar una y ocultar el otro.
import { createHash, randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { eventosDeEjemplo } from "@/catalogo/sembrar";

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x02, 0xff, 0xd9]);
const FOTO = "f2e2e2e2-0000-4000-8000-000000000001";

function instantanea() {
  const eventos = eventosDeEjemplo();
  const productos = eventos.filter((e) => e.tipo === "producto");
  const retirado = productos.at(-1);
  const conFoto = productos[0];
  if (!retirado || !conFoto) throw new Error("El catálogo de ejemplo está vacío");
  conFoto.id = randomUUID();
  conFoto.version = "100000";
  conFoto.datos.fotos_principales = [
    {
      color_id: conFoto.datos.skus[0]?.color?.id ?? null,
      id: FOTO,
      hash: createHash("sha256").update(JPEG).digest("hex"),
      ancho: 64,
      alto: 48,
    },
  ];
  const suyos = new Set([retirado.entidad_id, ...retirado.datos.skus.map((s) => s.id)]);
  return { items: eventos.filter((e) => !suyos.has(e.entidad_id)), siguiente: null };
}

createServer((entrada, salida) => {
  entrada.resume();
  if (entrada.headers.authorization !== `Bearer ${process.env.ERP_API_TOKEN ?? ""}`) {
    salida.writeHead(401).end();
  } else if (entrada.url?.startsWith("/v1/fotos/")) {
    salida.writeHead(200, { "content-type": "image/jpeg" }).end(JPEG);
  } else {
    const cuerpo = entrada.url?.startsWith("/v1/catalogo/instantanea")
      ? instantanea()
      : { id: randomUUID(), estado: "registrado" };
    salida.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(cuerpo));
  }
}).listen(3200);
