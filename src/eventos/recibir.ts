import { verificarFirma } from "./firma";
import type { EstadoEvento } from "./procesar";
import { leerSobre, TIPOS_EVENTO, type Sobre } from "./sobre";

export type Rechazo = { eventoId: string | null; tipo: string | null; rutas: string[] };

export type Dependencias = {
  secretos: readonly string[];
  ahora: () => Date;
  procesar: (sobre: Sobre) => Promise<EstadoEvento>;
  registrarRechazo: (rechazo: Rechazo) => Promise<void>;
};

export type Respuesta = { status: 200 | 400 | 401 | 422 | 503; body: Record<string, unknown> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Del cuerpo ya firmado pero inválido solo se guarda lo que es seguro: un uuid y un tipo conocido. */
function identificar(entrada: unknown): Pick<Rechazo, "eventoId" | "tipo"> {
  const objeto = (typeof entrada === "object" && entrada !== null ? entrada : {}) as Record<
    string,
    unknown
  >;
  const { id, tipo } = objeto;
  return {
    eventoId: typeof id === "string" && UUID.test(id) ? id : null,
    tipo: TIPOS_EVENTO.find((t) => t === tipo) ?? null,
  };
}

/**
 * Orden fijo: primero la firma sobre el cuerpo crudo, y solo después se interpreta nada (spec 4.3).
 * Nunca se registran ni se devuelven secretos, firmas ni valores del evento.
 */
export async function recibirEvento(
  entrada: { cuerpo: string; cabecera: string | null },
  dependencias: Dependencias,
): Promise<Respuesta> {
  if (dependencias.secretos.length === 0) {
    return { status: 503, body: { error: "no_configurado" } };
  }

  const firma = verificarFirma({
    cabecera: entrada.cabecera,
    cuerpo: entrada.cuerpo,
    secretos: dependencias.secretos,
    ahora: dependencias.ahora(),
  });
  // Mismo mensaje para todo fallo de firma: no se le dice a un atacante qué falló.
  if (!firma.ok) return { status: 401, body: { error: "firma_invalida" } };

  let json: unknown;
  try {
    json = JSON.parse(entrada.cuerpo);
  } catch {
    return { status: 400, body: { error: "json_invalido" } };
  }

  const sobre = leerSobre(json);
  if (!sobre.ok) {
    await dependencias.registrarRechazo({ ...identificar(json), rutas: sobre.rutas });
    return { status: 422, body: { error: "evento_invalido", rutas: sobre.rutas } };
  }

  const estado = await dependencias.procesar(sobre.sobre);
  return { status: 200, body: { estado } };
}
