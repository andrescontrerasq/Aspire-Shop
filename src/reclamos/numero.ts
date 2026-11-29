// Número de reclamo: R-AAAA-NNNNNN. El correlativo es único y nunca se reutiliza; el año es el de
// Lima (UTC-5, sin horario de verano).

export function formatearNumeroReclamo(anio: number, correlativo: number): string {
  return `R-${anio}-${String(correlativo).padStart(6, "0")}`;
}

export function anioEnLima(fecha: Date): number {
  return new Date(fecha.getTime() - 5 * 3_600_000).getUTCFullYear();
}
