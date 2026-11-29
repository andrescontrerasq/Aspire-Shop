import { NextResponse } from "next/server";
import { entorno } from "@/config/servidor";
import { crearConexion } from "@/db/cliente";
import { eventosRechazados } from "@/db/esquema";
import { leerCuerpoLimitado } from "@/eventos/cuerpo";
import { procesarEvento } from "@/eventos/procesar";
import { recibirEvento } from "@/eventos/recibir";

// Receptor de eventos firmados del ERP (ADR 0003, spec 4.2 a 4.4). Solo lo llama el ERP.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAXIMO_BYTES = 1024 * 1024;

let conexion: ReturnType<typeof crearConexion> | undefined;
function baseDeDatos() {
  conexion ??= crearConexion(entorno.DATABASE_URL, { maxConexiones: 5 });
  return conexion.db;
}

export async function POST(request: Request) {
  const cuerpo = await leerCuerpoLimitado(request, MAXIMO_BYTES);
  if (!cuerpo.ok) return NextResponse.json({ error: "cuerpo_demasiado_grande" }, { status: 413 });

  const secretos = [entorno.EVENTOS_SECRETO_ACTUAL, entorno.EVENTOS_SECRETO_ANTERIOR].filter(
    (secreto): secreto is string => secreto !== undefined,
  );

  try {
    const respuesta = await recibirEvento(
      { cuerpo: cuerpo.texto, cabecera: request.headers.get("aspire-firma") },
      {
        secretos,
        ahora: () => new Date(),
        procesar: (sobre) => procesarEvento(baseDeDatos(), sobre),
        registrarRechazo: async (rechazo) => {
          await baseDeDatos().insert(eventosRechazados).values(rechazo);
        },
      },
    );
    return NextResponse.json(respuesta.body, { status: respuesta.status });
  } catch (error) {
    // Un 5xx hace que el ERP reintente. Sin el mensaje del error: puede traer datos del evento.
    console.error(
      "[eventos] error al procesar",
      error instanceof Error ? error.name : "desconocido",
    );
    return NextResponse.json({ error: "error_interno" }, { status: 500 });
  }
}
