import type { ResultadoConfirmar } from "./vinculo";

export const MENSAJE_ERP_NO_RESPONDE =
  "No pudimos consultar tus compras en este momento. Inténtalo de nuevo en unos minutos.";
export const MENSAJE_LIMITE_CODIGOS =
  "Se pidieron demasiados códigos. Espera un rato antes de pedir otro.";
export const MENSAJE_LIMITE = "Hiciste demasiados intentos. Espera un minuto e inténtalo de nuevo.";
/** No dice si el documento es de una clienta (mis-compras.md del ERP, M4 y regla 8). */
export const MENSAJE_NO_ENVIADO =
  "No pudimos enviar un código para ese documento. Si compraste con nosotros, acércate a una tienda con tu documento para registrar tu correo.";

const DE_CODIGO: Record<Exclude<ResultadoConfirmar, "vinculado">, string> = {
  incorrecto: "El código no es correcto. Revísalo y vuelve a escribirlo.",
  agotado: "Ese código ya no sirve porque se intentó demasiadas veces. Pide otro.",
  vencido: "El código venció. Pide otro.",
  usado: "Ese código ya se usó. Pide otro.",
  sin_codigo: "No hay un código pendiente. Pide uno.",
  limite: MENSAJE_LIMITE,
  falla: MENSAJE_ERP_NO_RESPONDE,
};

export const mensajeDeCodigo = (r: Exclude<ResultadoConfirmar, "vinculado">): string =>
  DE_CODIGO[r];
