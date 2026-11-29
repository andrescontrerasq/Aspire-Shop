// Qué solicitudes pasan por un límite por IP (ADR 0004). Función pura para poder probarla.

export type TipoLimite = "busqueda" | "reclamos";

export function limiteDeSolicitud(
  metodo: string,
  ruta: string,
  tieneConsulta: boolean,
): TipoLimite | null {
  if (ruta === "/buscar" && tieneConsulta) return "busqueda";
  if (ruta === "/libro-de-reclamaciones" && metodo === "POST") return "reclamos";
  return null;
}
