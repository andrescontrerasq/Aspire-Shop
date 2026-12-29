import { solicitudEventos, type Evento } from "../../contratos/esquemas";
import { verificarFirma } from "./firma";
import type { EstadoEvento } from "./procesar";

export type Rechazo = { eventoId: string | null; tipo: string | null; rutas: string[] };

export type Dependencias = {
  secretos: readonly string[];
  ahora: () => Date;
  procesar: (evento: Evento) => Promise<EstadoEvento>;
  registrarRechazo: (rechazo: Rechazo) => Promise<void>;
};

export type ResultadoEvento = "aplicado" | "duplicado" | "ignorado";

export type Respuesta = { status: 200 | 400 | 401 | 422 | 503; body: Record<string, unknown> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TIPOS = [
  "categoria",
  "marca",
  "producto",
  "precio",
  "disponibilidad",
  "tarifa_envio",
  "cliente_anonimizado",
  "pedido_anonimizado",
];
// La versión se guarda en un bigint de PostgreSQL.
const MAXIMA_VERSION = 9223372036854775807n;

const RESULTADO: Record<EstadoEvento, ResultadoEvento> = {
  procesado: "aplicado",
  repetido: "duplicado",
  ignorado: "ignorado",
};

/** Del cuerpo ya firmado pero inválido solo se guarda lo que es seguro: un uuid y un tipo conocido. */
function identificar(entrada: unknown): Pick<Rechazo, "eventoId" | "tipo"> {
  const objeto = (typeof entrada === "object" && entrada !== null ? entrada : {}) as Record<
    string,
    unknown
  >;
  const { id, tipo } = objeto;
  return {
    eventoId: typeof id === "string" && UUID.test(id) ? id : null,
    tipo: TIPOS.find((t) => t === tipo) ?? null,
  };
}

/** Rutas (sin valores) de los campos inválidos, agrupadas por la posición del evento en el lote. */
function rutasPorEvento(rutas: readonly (readonly PropertyKey[])[]): Map<number | null, string[]> {
  const grupos = new Map<number | null, string[]>();
  for (const ruta of rutas) {
    const [raiz, posicion] = ruta;
    const indice = raiz === "eventos" && typeof posicion === "number" ? posicion : null;
    const texto = ruta.map(String).join(".") || "(raíz)";
    const lista = grupos.get(indice) ?? [];
    if (!lista.includes(texto)) lista.push(texto);
    grupos.set(indice, lista);
  }
  return grupos;
}

/** Que no quepa en el bigint del que depende la idempotencia también invalida el evento. */
function rutasDeVersionInvalida(eventos: readonly Evento[]): (readonly PropertyKey[])[] {
  return eventos.flatMap((evento, i) => {
    const version = BigInt(evento.version);
    return version < 1n || version > MAXIMA_VERSION ? [["eventos", i, "version"]] : [];
  });
}

/**
 * Orden fijo: primero la firma sobre el cuerpo crudo, y solo después se interpreta nada (spec 4.3).
 * Recibe un lote `{ eventos: [...] }` (contrato `solicitudEventos`, hasta 100) y contesta un
 * resultado por evento. Un evento inválido invalida el lote entero (422). Nunca se registran ni se
 * devuelven secretos, firmas ni valores del evento.
 */
export async function recibirEventos(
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

  const lote = solicitudEventos.safeParse(json);
  const problemas = lote.success
    ? rutasDeVersionInvalida(lote.data.eventos)
    : lote.error.issues.map((i) => i.path);
  if (problemas.length > 0) {
    const eventosCrudos =
      typeof json === "object" && json !== null && "eventos" in json && Array.isArray(json.eventos)
        ? (json.eventos as unknown[])
        : [];
    const grupos = rutasPorEvento(problemas);
    for (const [indice, rutas] of grupos) {
      const crudo = indice === null ? undefined : eventosCrudos[indice];
      await dependencias.registrarRechazo({ ...identificar(crudo), rutas });
    }
    const rutas = [...grupos.values()].flat();
    return { status: 422, body: { error: "evento_invalido", rutas } };
  }

  if (!lote.success) throw new Error("inalcanzable: el lote ya se validó");
  const resultados: { id: string; resultado: ResultadoEvento }[] = [];
  for (const evento of lote.data.eventos) {
    // En orden: si uno falla, el error sube (5xx) y el ERP reintenta; lo ya aplicado es idempotente.
    const estado = await dependencias.procesar(evento);
    resultados.push({ id: evento.id, resultado: RESULTADO[estado] });
  }
  return { status: 200, body: { resultados } };
}
