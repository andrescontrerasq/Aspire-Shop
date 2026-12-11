// Consentimientos de la cuenta (Ley 29733). Cada cambio es un registro nuevo con fecha; el
// anterior no se edita. La versión dice con qué texto de `/privacidad` se aceptó.

export const VERSION_POLITICA_PRIVACIDAD = "2026-12-11";

export const FINALIDADES_CONSENTIMIENTO = ["privacidad", "contacto_comercial"] as const;
export type FinalidadConsentimiento = (typeof FINALIDADES_CONSENTIMIENTO)[number];
