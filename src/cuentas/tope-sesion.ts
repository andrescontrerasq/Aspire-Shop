// Tope absoluto de la sesión (ADR 0007): aunque la persona use la tienda a diario y la sesión se
// renueve, a los 30 días de haber ingresado se pide la contraseña de nuevo. Better Auth solo trae
// el vencimiento por inactividad; este tope se comprueba al leer la sesión.

export const TOPE_ABSOLUTO_DIAS = 30;

const MS_DIA = 24 * 60 * 60 * 1000;

export function superaElTopeAbsoluto(creadaEn: Date, ahora: Date = new Date()): boolean {
  return ahora.getTime() - creadaEn.getTime() >= TOPE_ABSOLUTO_DIAS * MS_DIA;
}
