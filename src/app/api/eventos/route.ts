import { NextResponse } from "next/server";
import { entorno } from "@/config/servidor";
import { crearConexion, TIEMPO_MAXIMO_CONSULTA_MS } from "@/db/cliente";
import { eventosRechazados } from "@/db/esquema";
import { leerCuerpoLimitado } from "@/eventos/cuerpo";
import { catalogoCambio } from "@/catalogo/actual";
import { aplicarEvento } from "@/catalogo/aplicar";
import { procesarEvento } from "@/eventos/procesar";
import { recibirEventos } from "@/eventos/recibir";
import { sincronizadorDeFotos } from "@/fotos/servidor";

// Receptor de eventos firmados del ERP, en lotes (ADR 0003, spec 4.2 a 4.5). Solo lo llama el ERP.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Un lote trae hasta 100 eventos y un `producto` con muchos SKUs pesa varios KB.
const MAXIMO_BYTES = 4 * 1024 * 1024;

let conexion: ReturnType<typeof crearConexion> | undefined;
function baseDeDatos() {
  conexion ??= crearConexion(entorno.DATABASE_URL, {
    maxConexiones: 5,
    tiempoMaximoMs: TIEMPO_MAXIMO_CONSULTA_MS,
  });
  return conexion.db;
}

export async function POST(request: Request) {
  const cuerpo = await leerCuerpoLimitado(request, MAXIMO_BYTES);
  if (!cuerpo.ok) return NextResponse.json({ error: "cuerpo_demasiado_grande" }, { status: 413 });

  const secretos = [entorno.EVENTOS_SECRETO_ACTUAL, entorno.EVENTOS_SECRETO_ANTERIOR].filter(
    (secreto): secreto is string => secreto !== undefined,
  );

  let huboCambios = false;
  try {
    const respuesta = await recibirEventos(
      { cuerpo: cuerpo.texto, cabecera: request.headers.get("aspire-firma") },
      {
        secretos,
        ahora: () => new Date(),
        procesar: async (evento) => {
          const estado = await procesarEvento(baseDeDatos(), evento, aplicarEvento);
          if (estado === "procesado") huboCambios = true;
          // Un producto nuevo o cambiado puede traer fotos: se bajan en segundo plano, sin hacer
          // esperar al ERP ni fallar el evento si el ERP o el disco tienen un problema.
          if (estado === "procesado" && evento.tipo === "producto") {
            void sincronizadorDeFotos().solicitar();
          }
          return estado;
        },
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
  } finally {
    // Una vez por lote, también si se cortó a la mitad: lo ya aplicado se debe ver.
    if (huboCambios) catalogoCambio();
  }
}
