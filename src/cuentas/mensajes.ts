import { APIError } from "better-auth/api";

// Mensajes en español para la persona. Los de Better Auth vienen en inglés y algunos revelan más de
// lo debido, así que se traducen por estado HTTP y nunca se muestra el texto original.

export const MENSAJE_CREDENCIALES = "El correo o la contraseña no son correctos.";
export const MENSAJE_DEMASIADOS_INTENTOS =
  "Hiciste demasiados intentos. Espera unos minutos e inténtalo de nuevo.";
export const MENSAJE_NO_DISPONIBLE =
  "Las cuentas no están disponibles por ahora. Inténtalo de nuevo más tarde.";
export const MENSAJE_FALLO_GENERAL = "No pudimos completar la solicitud. Inténtalo de nuevo.";
export const MENSAJE_ENLACE_INVALIDO = "El enlace venció o ya se usó. Pide uno nuevo.";

export function estadoDeError(error: unknown): number | null {
  return error instanceof APIError ? Number(error.statusCode) : null;
}

export function mensajeDeIngreso(estado: number | null): string {
  if (estado === 429) return MENSAJE_DEMASIADOS_INTENTOS;
  if (estado === 403) return "Confirma tu correo para ingresar. Te enviamos un enlace nuevo.";
  return MENSAJE_CREDENCIALES;
}
