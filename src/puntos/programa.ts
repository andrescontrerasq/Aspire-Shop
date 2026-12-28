import { ErrorErp, type ClientePuntos, type PuntosCliente } from "@/reconciliacion/cliente-erp";

// Saldo e inscripción en el programa de puntos (puntos.md del ERP, sección 10). El saldo no se guarda
// en la tienda: se pregunta al ERP cada vez. `clienteId` sale siempre de la sesión.

export type ResultadoPuntos =
  | { tipo: "puntos"; puntos: PuntosCliente }
  /** La cuenta no está vinculada por «Mis compras» (PP-9). */
  | { tipo: "sin_vinculo" }
  | { tipo: "falla" };

export type ResultadoInscripcion =
  | "inscrito"
  /** Los términos cambiaron mientras los leía: hay que mostrarlos de nuevo. */
  | "terminos"
  /** Solo se inscribe quien tiene DNI o carné de extranjería. */
  | "documento"
  | "sin_vinculo"
  | "limite"
  | "falla";

/** Una falla del ERP se vuelve un resultado y deja rastro sin datos personales; otro error sigue. */
export function fallaDelErp(error: unknown, accion: string): "sin_vinculo" | "limite" | "falla" {
  if (!(error instanceof ErrorErp)) throw error;
  if (error.estado === 404) return "sin_vinculo";
  console.error(`[puntos] ${accion}: estado ${error.estado ?? "sin respuesta"}`);
  return error.estado === 429 ? "limite" : "falla";
}

export async function leerPuntos(
  erp: Pick<ClientePuntos, "puntosDeCliente">,
  clienteId: string,
): Promise<ResultadoPuntos> {
  try {
    const puntos = await erp.puntosDeCliente(clienteId);
    return puntos ? { tipo: "puntos", puntos } : { tipo: "sin_vinculo" };
  } catch (error) {
    fallaDelErp(error, "leer puntos");
    return { tipo: "falla" };
  }
}

export async function inscribir(
  erp: Pick<ClientePuntos, "inscribirEnPuntos">,
  clienteId: string,
  terminosVersion: string,
): Promise<ResultadoInscripcion> {
  try {
    const r = await erp.inscribirEnPuntos(clienteId, terminosVersion);
    if (r.ok) return "inscrito";
    const codigo = r.error.error;
    // Un doble envío o una respuesta perdida: ya quedó hecha.
    if (codigo === "puntos_ya_inscrito") return "inscrito";
    if (codigo === "puntos_terminos") return "terminos";
    if (codigo === "puntos_documento") return "documento";
    console.error(`[puntos] inscribir: ${codigo}`);
    return "falla";
  } catch (error) {
    return fallaDelErp(error, "inscribir");
  }
}
